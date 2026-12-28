import argparse
import csv
import hashlib
import hmac
import json
import os
import sqlite3
import tempfile
from collections import Counter
from datetime import date, datetime, timedelta
from math import isfinite
from pathlib import Path

from normalization import ingredients

PRIVATE = Path(__file__).resolve().parent / "private"
DB = PRIVATE / "clinical.db"
LAB_UNITS = json.loads(
    Path(__file__).with_name("lab_units.json").read_text(encoding="utf8")
)
FILES = ["patients", "conditions", "medications", "observations"]


def day(s):
    return datetime.fromisoformat(s).date().isoformat()


def shifted_end(value, shift, start):
    if not value or not value.strip():
        return None
    end = (date.fromisoformat(day(value)) + shift).isoformat()
    if end < start:
        return None
    return end


def audit_end(db, name, rows, raw, end, field, rules):
    if end:
        rules[field + "_shifted"] += 1
    elif raw and raw.strip():
        rules[field + "_before_start"] += 1
        db.execute(
            "insert into correction values(?,?,?)",
            (name, rows + 1, field + " before start cleared"),
        )
    else:
        rules[field + "_blank"] += 1


def build(folder, root=PRIVATE):
    root.mkdir(exist_ok=True)
    key = root / "key"
    if not key.exists():
        key.write_bytes(os.urandom(32))
    secret = key.read_bytes()
    if len(secret) != 32:
        raise ValueError("Invalid private key length")
    with tempfile.TemporaryDirectory(dir=root) as stage:
        tmp = Path(stage) / "next.db"
        db = sqlite3.connect(tmp)
        try:
            ingest(folder, db, secret)
        finally:
            db.close()
        tmp.replace(root / "clinical.db")


def index_labs(db):
    # Keep both the unit check and the distinct patient count inside the index.
    db.execute("""
        CREATE INDEX IF NOT EXISTS lab_counts ON event(code,id,value,unit)
        WHERE kind='observations' AND value IS NOT NULL
    """)


def ingest(folder, db, secret):
    db.executescript("""
    pragma cache_size=-64000;
    create table person(id text primary key, born text,adult text,death text);
    create table ingredient(id text,name text);
    create table event(kind text,id text,day text,code text,value real,unit text,stop text);
    create table correction(source text,record integer,reason text);
    create table rejection(source text,record integer,reason text);
    create table summary(payload text);
    """)
    people, files = {}, []
    quality = Counter(mapped_drugs=0, unmapped_drugs=0)
    units = dict(LAB_UNITS)
    for name in FILES:
        rules, reasons = Counter(), Counter()
        seen = set()
        rows = bad = 0
        with (Path(folder) / (name + ".csv")).open(
            encoding="utf-8-sig", newline=""
        ) as f:
            reader = csv.DictReader(f)
            required = {
                "patients": "Id BIRTHDATE",
                "conditions": "PATIENT START CODE",
                "medications": "PATIENT START CODE DESCRIPTION",
                "observations": "PATIENT DATE CODE VALUE UNITS",
            }[name].split()
            if reader.fieldnames and len(set(reader.fieldnames)) != len(
                reader.fieldnames
            ):
                raise ValueError(name + ": duplicate column")
            if not set(required).issubset(reader.fieldnames or []):
                raise ValueError(name + ": missing required column")
            for rows, r in enumerate(reader, 1):
                try:
                    if None in r or None in r.values():
                        raise ValueError("malformed row")
                    if "" in r.values():
                        rules["rows_with_blanks"] += 1
                    raw = r["Id" if name == "patients" else "PATIENT"].strip()
                    if not raw:
                        raise ValueError("missing reference")
                    if name == "patients":
                        if raw in people:
                            raise ValueError("duplicate patient")
                        token = hmac.digest(secret, raw.encode(), "sha256").hex()
                        birth = date.fromisoformat(day(r["BIRTHDATE"]))
                        # Shift the actual birthday threshold, never recompute age from shifted dates.
                        adult = birth.replace(day=1, year=birth.year + 18) + timedelta(
                            days=birth.day - 1
                        )
                        # Derive offsets independently of the identifier held in SQLite.
                        seed = hmac.digest(
                            secret, b"shift-v1:" + bytes.fromhex(token), "sha256"
                        )
                        shift = timedelta(
                            days=1 + int.from_bytes(seed[:4], "big") % 365
                        )
                        born = (birth + shift).isoformat()
                        death = shifted_end(r.get("DEATHDATE"), shift, born)
                        db.execute(
                            "insert into person values(?,?,?,?)",
                            (token, born, (adult + shift).isoformat(), death),
                        )
                        audit_end(
                            db, name, rows, r.get("DEATHDATE"), death, "death", rules
                        )
                        people[raw] = token, shift
                        continue
                    if raw not in people:
                        raise ValueError("unknown patient")
                    when = day(r["DATE" if name == "observations" else "START"])
                    token, shift = people[raw]
                    when = (date.fromisoformat(when) + shift).isoformat()
                    stop = shifted_end(r.get("STOP"), shift, when)
                    code = r["CODE"].strip()
                    if not code:
                        raise ValueError("missing code")
                    val, unit = None, ""
                    if name == "medications":
                        drugs = ingredients(r["DESCRIPTION"])
                        if not drugs:
                            raise ValueError("unmapped drug")
                        if "metformin" in drugs:
                            code = "metformin"
                    if name == "observations":
                        unit = r["UNITS"].strip()
                        if not r["VALUE"].strip():
                            raise ValueError("blank observation")
                        if code == "4548-4" and unit != "%":
                            raise ValueError("wrong unit")
                        if (
                            code == "4548-4"
                            or (r.get("TYPE") or "numeric").strip().lower() == "numeric"
                        ):
                            val = float(r["VALUE"])
                            if not isfinite(val):
                                raise ValueError("invalid value")

                    digest = hashlib.sha256(
                        json.dumps(r, ensure_ascii=False).encode()
                    ).digest()
                    if digest in seen:
                        raise ValueError("duplicate row")
                    seen.add(digest)
                    if name == "medications":
                        quality["mapped_drugs"] += 1
                        db.executemany(
                            "insert into ingredient values(?,?)",
                            ((token, d) for d in drugs),
                        )
                    if name == "observations":
                        if code == "10834-0" and unit == "g/dL" and val is not None:
                            val, unit = val * 10, "g/L"
                            quality["mass_converted"] += 1
                        if code in {"1742-6", "1920-8", "6768-6"} and unit == "[iU]/L":
                            unit = "U/L"
                            quality["unit_alias"] += 1
                        if code == "33914-3" and unit == "mL/min":
                            code = "33914-3-unindexed"
                            quality["separate_unit"] += 1
                        if val is not None:
                            if not unit:
                                raise ValueError("missing numeric unit")
                            if not isfinite(val):
                                raise ValueError("invalid value")
                            if units.setdefault(code, unit) != unit:
                                raise ValueError("conflicting unit")

                        else:
                            rules["non_numeric_event"] += 1
                    else:
                        audit_end(db, name, rows, r.get("STOP"), stop, "stop", rules)
                    db.execute(
                        "insert into event values(?,?,?,?,?,?,?)",
                        (name, token, when, code, val, unit, stop),
                    )
                except (ValueError, OverflowError) as e:
                    reason = str(e)
                    if reason not in {
                        "malformed row",
                        "unmapped drug",
                        "missing numeric unit",
                        "blank observation",
                        "conflicting unit",
                        "unknown patient",
                        "duplicate patient",
                        "missing reference",
                        "missing code",
                        "wrong unit",
                        "duplicate row",
                    }:
                        reason = "invalid date or value"
                    db.execute(
                        "insert into rejection values(?,?,?)", (name, rows + 1, reason)
                    )
                    if reason == "unmapped drug":
                        quality["unmapped_drugs"] += 1
                    reasons[reason] += 1
                    bad += 1
        rules["shifted_rows"] = rows - bad
        files.append(
            {
                "name": name,
                "rows": rows,
                "rejected": bad,
                "rules": dict(rules),
                "reasons": dict(reasons),
            }
        )
        print(files[-1], flush=True)
    db.execute("create index drugs on ingredient(name,id)")
    db.execute("create index lookup on event(kind,code,id,day)")
    index_labs(db)
    counts = db.execute("""
    with diabetes as (select distinct id from event where kind='conditions' and code='44054006'),
    first_rx as (select id,min(day) as start from event where kind='medications' and code='metformin' group by id),
    treated as (select * from diabetes join first_rx using(id)),
    adults as (select * from treated join person using(id) where adult<=start)
    select (select count(*) from diabetes),(select count(*) from treated),(select count(*) from adults),
    count(*) from adults a where exists(select 1 from event e where e.kind='observations'
    and e.code='4548-4' and e.id=a.id and e.day>a.start and e.value>5.7)
    """).fetchone()
    cohort = [
        {"stage": s, "count": n if n >= 10 else None}
        for s, n in zip(
            ["Diabetes", "Metformin", "Adult at start", "Later elevated HbA1c"], counts
        )
    ]
    db.execute(
        "insert into summary values(?)",
        (json.dumps({"files": files, "cohort": cohort, "quality": dict(quality)}),),
    )
    db.commit()

    print(cohort)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    build(parser.parse_args().folder)
