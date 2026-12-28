import json
import sqlite3
from contextlib import closing
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from pipeline import DB

app = FastAPI()


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, exc: RequestValidationError):
    return JSONResponse({"detail": "Invalid query"}, status_code=422)


def connect():
    if not DB.exists():
        raise HTTPException(503, "Run pipeline first")
    return closing(sqlite3.connect(DB.as_uri() + "?mode=ro", uri=True))


@app.get("/api/summary")
def summary():
    with connect() as db:
        result = json.loads(db.execute("select payload from summary").fetchone()[0])
        patients = next(f for f in result["files"] if f["name"] == "patients")
        if patients["rows"] - patients["rejected"] < 10:
            raise HTTPException(403, "Count suppressed")
        meds = next(f for f in result["files"] if f["name"] == "medications")
        result["quality"].setdefault(
            "unmapped_drugs", meds.get("reasons", {}).get("unmapped drug", 0)
        )
        result["quality"].setdefault("mapped_drugs", 0)
        return result


class Query(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    kind: Literal["diagnosis", "drug", "lab"]
    code: str = Field(min_length=1, max_length=80, pattern=r"^[a-zA-Z0-9 -]+$")
    above: float | None = Field(default=None, strict=True)


@app.post("/api/count")
def count(q: Query):
    code = q.code.strip().lower()
    if (
        (q.kind != "lab" and "above" in q.model_fields_set)
        or not code
        or (q.kind == "lab") != (q.above is not None)
    ):
        raise HTTPException(422, "Check threshold and code")
    kind = {"diagnosis": "conditions", "drug": "medications", "lab": "observations"}[
        q.kind
    ]
    sql = "select count(distinct id) from event where kind=? and code=?"
    args = [kind, code.upper() if code in {"daly", "qaly", "qols"} else code]
    with connect() as db:
        if q.kind == "drug":
            sql = "select count(distinct id) from ingredient where name=?"
            args = [code]
        if q.kind == "lab":
            units = db.execute(
                "select distinct unit from event where kind=? and code=? and value is not null",
                args,
            ).fetchall()
            if not units:
                raise HTTPException(403, "Count suppressed")
            if len(units) != 1 or not units[0][0]:
                raise HTTPException(422, "No verified common unit")
            sql += " and value>?"
            args.append(q.above)
        n = db.execute(sql, args).fetchone()[0]
        if n < 10:
            raise HTTPException(403, "Count suppressed")
        return {"count": n}


dist = DB.parent.parent / "frontend" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True))
