Use relative URLs. Vite proxy /api to http://127.0.0.1:8000. Production serves frontend/dist from FastAPI.
GET /api/summary returns the shape in summary.json. Counts are unique patients for cohort stages and input rows for files. null means suppressed (<10), never display as zero. Rejected includes duplicates. No individual data.
Research stages are cumulative. Diabetes diagnosis anytime (44054006), any metformin, age >=18 at earliest metformin START, HbA1c (4548-4) strictly >5.7% on a later calendar day.
POST /api/count JSON body exactly one of
{"kind":"diagnosis","code":"44054006"}
{"kind":"drug","code":"metformin"}
{"kind":"lab","code":"4548-4","above":5.7}
Drug takes a generic name. Lab threshold is strict, numeric, in normalized units. Success 200 {"count":42}. Under 10 including zero 403 {"detail":"Count suppressed"}. Invalid 422. For refusal demo use diagnosis 999999999999. API is local only. No upload or authentication UI.
summary.json is a fictional layout fixture only. Copy into frontend for demo if needed. Never silently fall back to it.
Each live file also includes rules and reasons dictionaries. Missing keys mean zero. The top-level quality dictionary contains aggregate normalization totals. These are operational row counts, not patient cohorts. HTTP 403 suppresses absent numeric tests. HTTP 422 covers ambiguous or unavailable units.

## Optional summary quality metrics

GET /api/summary can include a top-level quality object. Each field is an optional nonnegative integer counting input rows. A missing metric is unavailable. An explicit zero is a measured zero. The fictional demo fixture omits this object.

| Field | What it counts |
| --- | --- |
| mapped_drugs | Accepted prescription rows with one or more recognized ingredients. Combination products count once. |
| unmapped_drugs | Prescription rows rejected because no ingredient was recognized. |
| separate_unit | Unindexed mL/min results for 33914-3 separated from body-surface-area-indexed results. |
| unit_alias | Enzyme measurements relabeled from [iU]/L to U/L without changing the value. |
| mass_converted | Measurements for 10834-0 multiplied by ten to convert g/dL to g/L. |

The lab count endpoint considers any qualifying reading. The final cohort additionally requires diabetes, age at first metformin exposure and a qualifying reading strictly after that start date.
GET /api/summary also returns 403 when the entire accepted patient population is below ten. This prevents deriving a small population from the ingestion counts. Private operator audits remain available locally.
