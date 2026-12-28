"""Independently check cohort membership, not just public counts."""

import csv
import hmac
import sqlite3
import sys
from contextlib import closing
from datetime import date
from pathlib import Path

from pipeline import PRIVATE


def verify(folder, root=PRIVATE):
    def read(name):
        with (Path(folder) / (name + ".csv")).open(
            encoding="utf-8-sig", newline=""
        ) as f:
            yield from csv.DictReader(f)

    births = {r["Id"]: date.fromisoformat(r["BIRTHDATE"]) for r in read("patients")}
    diagnosed = {r["PATIENT"] for r in read("conditions") if r["CODE"] == "44054006"}
    first = {}
    for r in read("medications"):
        if any(
            word in r["DESCRIPTION"].lower() for word in ("metformin", "glucophage")
        ):
            i = r["PATIENT"]
            d = date.fromisoformat(r["START"][:10])
            first[i] = min(first.get(i, d), d)
    treated = diagnosed & first.keys()

    def age(d, b):
        return d.year - b.year - ((d.month, d.day) < (b.month, b.day))

    adults = {i for i in treated if age(first[i], births[i]) >= 18}
    found = set()
    for r in read("observations"):
        i = r["PATIENT"]
        if (
            i in adults
            and r["CODE"] == "4548-4"
            and r["UNITS"] == "%"
            and float(r["VALUE"]) > 5.7
            and date.fromisoformat(r["DATE"][:10]) > first[i]
        ):
            found.add(i)
    secret = (root / "key").read_bytes()
    with closing(
        sqlite3.connect((root / "clinical.db").as_uri() + "?mode=ro", uri=True)
    ) as db:
        # Latest high reading after the earliest prescription is equivalent to any later high.
        rows = db.execute("""
        WITH d AS (SELECT DISTINCT id FROM event WHERE kind='conditions' AND code='44054006'),
        m AS (SELECT id,min(day) start FROM event WHERE kind='medications' AND code='metformin' GROUP BY id),
        h AS (SELECT id,max(day) last_high FROM event WHERE kind='observations' AND code='4548-4'
            AND unit='%' AND value>5.7 GROUP BY id)
        SELECT id,start,adult,last_high FROM d JOIN person USING(id)
        LEFT JOIN m USING(id) LEFT JOIN h USING(id)""")
        actual = [set() for _ in range(4)]
        for token, start, adult, last in rows:
            actual[0].add(token)
            if start:
                actual[1].add(token)
                if start >= adult:
                    actual[2].add(token)
                    if last and last > start:
                        actual[3].add(token)
        import json

        published = json.loads(db.execute("select payload from summary").fetchone()[0])
        counts = []
        for j, group in enumerate([diagnosed, treated, adults, found]):
            expected = {hmac.digest(secret, i.encode(), "sha256").hex() for i in group}
            n = len(group) if len(group) >= 10 else None
            if expected != actual[j] or published["cohort"][j]["count"] != n:
                raise RuntimeError(
                    f"Stage {j + 1} disagrees. Inspect source quality and rebuild."
                )
            counts.append(n)
        return counts


if __name__ == "__main__":
    try:
        print("All four memberships match. Released counts:", verify(sys.argv[1]))
    except (KeyError, ValueError, TypeError):
        sys.exit(
            "Invalid source data. Use the clean official files for independent verification."
        )
