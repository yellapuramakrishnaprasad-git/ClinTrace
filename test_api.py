import csv
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

import api
from pipeline import build


class Checks(unittest.TestCase):
    def test_boundaries(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)

            def write(name, header, rows):
                with (root / (name + ".csv")).open("w", newline="") as out:
                    csv.writer(out).writerows([header.split(), *rows])

            ids = list(range(13))
            write("patients", "Id BIRTHDATE", [(i, "2000-01-01") for i in ids])
            write(
                "conditions",
                "PATIENT START CODE",
                [(i, "2020-01-01", 44054006) for i in ids + [99]]
                + [(i, "2020-01-01", 1) for i in ids[:9]],
            )
            write(
                "medications",
                "PATIENT START CODE DESCRIPTION",
                [
                    (i, "2018-01-01" if i != 12 else "2017-12-31", 2, "Metformin")
                    for i in ids
                ],
            )
            lab = [0, "2018-01-02", "4548-4", 6, "%"]
            write(
                "observations",
                "PATIENT DATE CODE VALUE UNITS",
                [
                    [
                        i,
                        "2018-01-02" if i != 10 else "2018-01-01T23:59:00-05:00",
                        "4548-4",
                        6 if i != 11 else 5.7,
                        "%",
                    ]
                    for i in ids
                ]
                + [lab, lab[:4] + ["mg"], [0, "2018-02-30", *lab[2:]]],
            )
            build(root, root)
            with (
                patch.object(api, "DB", root / "clinical.db"),
                TestClient(api.app) as client,
            ):
                s = client.get("/api/summary").json()
                self.assertEqual([r["count"] for r in s["cohort"]], [13, 13, 12, 10])
                self.assertEqual([r["rejected"] for r in s["files"]], [0, 1, 0, 3])

                def query(**data):
                    return client.post("/api/count", json=data)

                self.assertEqual(query(kind="diagnosis", code="1").status_code, 403)
                self.assertEqual(
                    query(kind="drug", code="metformin").json(), {"count": 13}
                )
                self.assertEqual(
                    query(kind="lab", code="4548-4", above=5.7).json(), {"count": 12}
                )
                self.assertEqual(query(kind="lab", code="4548-4").status_code, 422)
                self.assertEqual(
                    query(kind="diagnosis", code="1", patient="secret").status_code, 422
                )

    def test_shift_units_and_drugs(self):
        import sqlite3
        from datetime import date

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)

            def fixture(name, header, row):
                with (root / (name + ".csv")).open("w", newline="") as f:
                    w = csv.writer(f)
                    w.writerow(header.split())
                    for i in range(10):
                        w.writerow([f"private-{i}", *row(i)])

            fixture("patients", "Id BIRTHDATE", lambda i: ["2000-02-29"])
            fixture(
                "conditions", "PATIENT START CODE", lambda i: ["2018-02-28", "44054006"]
            )
            fixture(
                "medications",
                "PATIENT START CODE DESCRIPTION",
                lambda i: ["2018-03-01", 2, "Amoxicillin 250 MG / Clavulanate 125 MG"],
            )
            fixture(
                "observations",
                "PATIENT DATE CODE VALUE UNITS TYPE",
                lambda i: [
                    "2018-03-02",
                    "10834-0",
                    3 if i % 2 else 30,
                    "g/dL" if i % 2 else "g/L",
                    "numeric",
                ],
            )
            build(root, root)

            def inspect():
                db = sqlite3.connect(root / "clinical.db")
                try:
                    return db.execute(
                        "select id,born,adult from person order by id"
                    ).fetchall()
                finally:
                    db.close()

            before = inspect()
            for token, born, adult in before:
                self.assertNotIn("private-", token)
                offset = (date.fromisoformat(born) - date(2000, 2, 29)).days
                self.assertGreater(offset, 0)
                self.assertEqual(
                    offset, (date.fromisoformat(adult) - date(2018, 3, 1)).days
                )
            build(root, root)
            self.assertEqual(inspect(), before)
            with (
                patch.object(api, "DB", root / "clinical.db"),
                TestClient(api.app) as client,
            ):
                for drug in ["amoxicillin", "clavulanate"]:
                    self.assertEqual(
                        client.post(
                            "/api/count", json={"kind": "drug", "code": drug}
                        ).json(),
                        {"count": 10},
                    )
                self.assertEqual(
                    client.post(
                        "/api/count",
                        json={"kind": "lab", "code": "10834-0", "above": 29},
                    ).json(),
                    {"count": 10},
                )
                self.assertNotIn("private-", client.get("/api/summary").text)

    def test_generic_names(self):
        from normalization import ingredients

        self.assertEqual(
            ingredients("Norinyl 1+50 28 Day Pack"), ("norethindrone", "mestranol")
        )
        self.assertEqual(ingredients("Verzenio 100 MG Oral Tablet"), ("abemaciclib",))
        self.assertEqual(ingredients("unrecognized"), ())

    def test_validation_never_echoes_input(self):
        with TestClient(api.app) as client:
            for body in [
                {"kind": "drug", "code": "private", "above": None},
                {"kind": "lab", "code": "private", "above": True},
                {"kind": "drug", "code": "private", "id": 1},
            ]:
                response = client.post("/api/count", json=body)
                self.assertEqual(response.status_code, 422)
                self.assertNotIn("private", response.text)

    def test_chronology_and_atomic_rebuild(self):
        import sqlite3
        from contextlib import closing
        from datetime import date

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, content in {
                "patients": "Id,BIRTHDATE,DEATHDATE\nsecret-ref,2000-01-01,2024-01-01",
                "conditions": "PATIENT,START,STOP,CODE\nsecret-ref,2020-01-01,2021-01-01,44054006",
                "medications": "PATIENT,START,STOP,CODE,DESCRIPTION\nsecret-ref,2018-01-01,2017-12-31,2,Metformin\nsecret-ref,2019-01-01,,3,Unknown",
                "observations": "PATIENT,DATE,CODE,VALUE,UNITS\nsecret-ref,2018-01-02,4548-4,6,%",
            }.items():
                (root / (name + ".csv")).write_text(content)
            build(root, root)
            (root / "observations.csv").write_text("bad header")
            with self.assertRaises(ValueError):
                build(root, root)
            with closing(sqlite3.connect(root / "clinical.db")) as db:
                born, death = db.execute("select born,death from person").fetchone()
                offset = date.fromisoformat(born) - date(2000, 1, 1)
                self.assertEqual(date.fromisoformat(death) - offset, date(2024, 1, 1))
                events = {
                    kind: (date.fromisoformat(day) - offset, stop)
                    for kind, day, stop in db.execute("select kind,day,stop from event")
                }
                self.assertEqual(events["medications"], (date(2018, 1, 1), None))
                self.assertEqual(events["observations"][0], date(2018, 1, 2))
                self.assertEqual(
                    date.fromisoformat(events["conditions"][1]) - offset,
                    date(2021, 1, 1),
                )
                self.assertEqual(
                    db.execute("select reason from correction").fetchone()[0],
                    "stop before start cleared",
                )
                self.assertEqual(
                    db.execute("select reason from rejection").fetchone()[0],
                    "unmapped drug",
                )
                self.assertNotIn("secret-ref", str(list(db.iterdump())))

    def test_import_order_and_small_file_privacy(self):
        import sqlite3
        from contextlib import closing

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, content in {
                "patients": "Id,BIRTHDATE\nx,1990-01-01",
                "conditions": "PATIENT,START,CODE\nx,2020-01-01,44054006",
                "medications": "PATIENT,START,CODE,DESCRIPTION\nx,2018-01-01,2,Metformin",
                "observations": "PATIENT,DATE,CODE,VALUE,UNITS\nx,2018-01-02,10834-0,2,mg\nx,2018-01-03,10834-0,2,g/dL\nx,2018-01-04,10834-0,2,",
            }.items():
                (root / (name + ".csv")).write_text(content)
            build(root, root)
            with closing(sqlite3.connect(root / "clinical.db")) as db:
                self.assertEqual(
                    db.execute(
                        "select value,unit from event where kind='observations'"
                    ).fetchall(),
                    [(20.0, "g/L")],
                )
                self.assertEqual(
                    set(db.execute("select reason from rejection")),
                    {("conflicting unit",), ("missing numeric unit",)},
                )
            with (
                patch.object(api, "DB", root / "clinical.db"),
                TestClient(api.app) as client,
            ):
                self.assertEqual(client.get("/api/summary").status_code, 403)
                self.assertEqual(
                    client.post(
                        "/api/count", json={"kind": "diagnosis", "code": "44054006"}
                    ).status_code,
                    403,
                )

    def test_membership_swap(self):
        from contextlib import redirect_stdout
        from io import StringIO

        from demo import demo

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, content in {
                "patients": "Id,BIRTHDATE\nx,1990-01-01",
                "conditions": "PATIENT,START,CODE\nx,2020-01-01,44054006",
                "medications": "PATIENT,START,CODE,DESCRIPTION\nx,2018-01-01,2,Metformin",
                "observations": "PATIENT,DATE,CODE,VALUE,UNITS\nx,2018-01-02,4548-4,6,%",
            }.items():
                (root / (name + ".csv")).write_text(content)
            log = StringIO()
            with (
                patch.object(api, "summary", return_value={"files": [], "cohort": []}),
                redirect_stdout(log),
            ):
                demo(root)
            self.assertIn("membership mismatch detected", log.getvalue())
