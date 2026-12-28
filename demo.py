"""Short, repeatable demo. Mutate copies in temporary storage only."""

import csv
import io
import sqlite3
import sys
from contextlib import closing, redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

import api
from pipeline import build
from verify import verify


def demo(source):
    result = api.summary()
    for stage in result["cohort"]:
        print(
            stage["stage"],
            stage["count"] if stage["count"] is not None else "suppressed",
        )
    for f in result["files"]:
        print(f["name"], f["rows"], "rows, rejected:", f["rejected"], f["reasons"])

    def sample(name):
        with (source / (name + ".csv")).open(
            encoding="utf-8-sig", newline=""
        ) as stream:
            return next(csv.DictReader(stream))

    with TemporaryDirectory() as temp:
        root = Path(temp)
        person = sample("patients")

        def write(name, *rows):
            with (root / (name + ".csv")).open(
                "w", newline="", encoding="utf-8"
            ) as out:
                writer = csv.DictWriter(out, fieldnames=rows[0].keys())
                writer.writeheader()
                writer.writerows(rows)

        other = dict(person, Id=person["Id"] + "-copy")
        write("patients", person, other)
        for name in ("conditions", "medications"):
            entry = dict(sample(name), PATIENT=person["Id"], STOP="")
            write(name, entry)
        lab = dict(
            sample("observations"),
            PATIENT=person["Id"],
            CODE="4548-4",
            VALUE="6",
            UNITS="%",
            DATE="2020-01-01",
            TYPE="numeric",
        )
        write(
            "observations",
            lab,
            lab,
            dict(lab, UNITS="mg"),
            dict(lab, DATE="2020-02-31"),
            dict(lab, PATIENT="missing"),
        )
        with redirect_stdout(io.StringIO()):
            build(root, root)
        with (
            patch.object(api, "DB", root / "clinical.db"),
            TestClient(api.app) as client,
        ):
            if client.get("/api/summary").status_code != 403:
                raise RuntimeError("Tiny import leaked via summary")
            with closing(sqlite3.connect(root / "clinical.db")) as db:
                reasons = dict(
                    db.execute(
                        "select reason,count(*) from rejection where source='observations' group by reason"
                    )
                )
            for attack, reason in [
                ("Duplicate", "duplicate row"),
                ("Wrong HbA1c unit", "wrong unit"),
                ("February 31", "invalid date or value"),
                ("Orphan event", "unknown patient"),
            ]:
                if reasons.get(reason) != 1:
                    raise RuntimeError("Unexpected rejection behavior")
                print("PASS", attack, "-> rejected:", reason)
            response = client.post(
                "/api/count", json={"kind": "lab", "code": "4548-4", "above": 5.7}
            )
            if response.status_code != 403 or response.json() != {
                "detail": "Count suppressed"
            }:
                raise RuntimeError("Suppression failed")
            print("PASS Small cohort -> HTTP 403, count withheld")

        # Build a controlled cohort from copies, then change just one membership.
        write(
            "conditions",
            dict(
                sample("conditions"),
                PATIENT=person["Id"],
                CODE="44054006",
                START="2020-01-01",
                STOP="",
            ),
        )
        write(
            "medications",
            dict(
                sample("medications"),
                PATIENT=person["Id"],
                DESCRIPTION="Metformin",
                START="2020-01-01",
                STOP="",
            ),
        )
        write("observations", lab)
        with redirect_stdout(io.StringIO()):
            build(root, root)
        verify(root, root)
        with closing(sqlite3.connect(root / "clinical.db")) as db:
            db.execute("""update event set id=(select id from person except select id from event where kind='conditions')
                where kind='conditions'""")
            db.commit()
        try:
            verify(root, root)
        except RuntimeError as exc:
            if "Stage 1 disagrees" not in str(exc):
                raise
            print(
                "PASS Same diagnosis count, different patient -> membership mismatch detected"
            )
        else:
            raise RuntimeError("Membership swap went undetected")


if __name__ == "__main__":
    demo(Path(sys.argv[1]))
