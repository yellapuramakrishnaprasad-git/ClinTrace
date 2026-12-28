"""Create a shareable aggregate-only demo from a successful local run."""

import sys
from contextlib import redirect_stdout
from html import escape
from io import StringIO
from pathlib import Path

from api import summary
from demo import demo
from verify import verify


def render(folder):
    verify(folder)
    stream = StringIO()
    with redirect_stdout(stream):
        demo(folder)
    checks = [
        line.split("PASS ", 1)[1]
        for line in stream.getvalue().splitlines()
        if line.startswith("PASS ")
    ]
    report = summary()
    stages = report["cohort"]
    total = sum(f["rows"] for f in report["files"])
    rejected = sum(f["rejected"] for f in report["files"])

    def display(stage):
        return "Withheld" if stage["count"] is None else str(stage["count"])

    bars = "".join(
        f'<div class="row"><span>{escape(s["stage"])}</span><meter min="0" max="{stages[0]["count"] or 1}" value="{s["count"] or 0}"></meter><b>{display(s)}</b></div>'
        for s in stages
    )
    cases = "".join(
        f"<li><b>Pass</b> {escape(c.replace('->', '→'))}</li>" for c in checks
    )
    audit = "".join(
        f"<details><summary>{escape(f['name'].title())} · {f['rows']:,} records</summary><pre>{escape(metrics({**f['rules'], **f['reasons']}))}</pre></details>"
        for f in report["files"]
    )
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClinTrace • Research demo</title>
<style>body{{margin:auto;max-width:780px;padding:4vw;font:16px/1.55 system-ui;color:#153449;background:#f1f6f7}}section{{padding:1.4rem;background:white;border-radius:16px;margin:18px 0}}h1{{line-height:1.15;font-size:clamp(24px,4vw,36px)}}h2{{font-size:19px;margin-top:0}}small,b,strong{{color:#006859}}strong{{font-size:42px}}.row{{display:grid;grid-template-columns:40% 1fr auto;align-items:center;gap:10px;margin:12px 0}}meter{{width:100%;height:24px}}ul{{list-style:none;padding:0}}li,details{{border-top:1px solid #ddd;padding:9px 0}}li b{{margin-right:14px}}summary{{cursor:pointer}}pre{{white-space:pre-wrap}}@media print{{body{{font-size:12px;padding:0}}section{{margin:0;padding:8px}}}}</style>
<small>CLINTRACE &nbsp; / &nbsp; SYNTHETIC DATA &nbsp; / &nbsp; SAVED DEMO</small>
<h1>Who had elevated HbA1c after starting metformin?</h1>
<section><strong>{display(stages[-1])}</strong> patients qualified
<p>Diabetes at any time, age 18 or older at the first prescription, and at least one HbA1c above 5.7% on a later calendar day. Same-day tests do not qualify.</p>{bars}<p><b>Verified</b> - Raw CSV and shifted database memberships matched at all four stages.</p></section>
<section><h2>What happened when we introduced errors?</h2>These checks ran against a separate temporary copy. The refusal check uses the API. The last check changes the patient behind a diagnosis while keeping the diagnosis total fixed.<ul>{cases}</ul></section>
<section><h2>Inspect the import</h2><p>{total:,} rows read · {rejected:,} rejected. Expand each file for rule counts. Rules can overlap.</p>{audit}
<details><summary>Normalization totals</summary><pre>{escape(metrics(report["quality"]))}</pre></details></section>
<small>MITRE Coherent Data Set · CC BY 4.0 · Aggregate results · Reproduce with python report.py and the input folder.</small></html>"""


def metrics(values):
    return "\n".join(
        f"{name.replace('_', ' ').capitalize()}: {count:,}"
        for name, count in values.items()
    )


if __name__ == "__main__":
    Path("demo.html").write_text(render(Path(sys.argv[1])), encoding="utf-8")
