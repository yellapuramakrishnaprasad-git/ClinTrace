# ClinTrace

**Dumroo Hackathon 2026 · Problem 3 · Mini Clinical Data Platform**

ClinTrace links four synthetic clinical files, standardizes prescriptions and lab results, and lets researchers query patient counts without viewing individual records. An independent check compares the patients in each cohort before and after date shifting.

[Design and AI log](submission.pdf) · [API contract](API_CONTRACT.md) · [Methods and audit](docs/methods.md) · [Terminology](TERMS.md)

## Research result

**66 patients** in the supplied synthetic extract met all four criteria. Each row below narrows the previous group. A reading exactly equal to 5.7% or taken on the first prescription day does not qualify.

| Cumulative eligibility | Unique patients |
| --- | ---: |
| Type 2 diabetes at any time (SNOMED 44054006) | 382 |
| At least one metformin prescription | 215 |
| At least 18 on the earliest metformin start date | 215 |
| HbA1c above 5.7% on a later calendar day (LOINC 4548-4) | **66** |

![ClinTrace dashboard showing aggregate results from the supplied synthetic extract](docs/dashboard.png)

## Try it without the dataset

Download [demo.html](demo.html) using GitHub’s **Download raw file** button and open it locally. This self-contained report shows saved aggregate results, the import audit, and six checks. The [one-page PDF](submission.pdf) explains the design and tradeoffs.

**The patient-swap test** moves a diagnosis between two synthetic records in a disposable database. The diagnosis count stays the same. The verifier catches the change by comparing cohort membership against an independent calculation from the original files. No identities appear in the test output.

## Reproduce the study

Use Python 3.11 or newer and Node.js 22.12+ with npm. The official synthetic data must be obtained separately from the Dumroo problem brief. Keep the extracted folder outside the repository. It must contain patients.csv, conditions.csv, medications.csv and observations.csv.

Run these commands from the repository root in a fresh Python environment. Replace the quoted path with the directory containing the four CSVs.

```sh
python -m pip install -r requirements.txt
python pipeline.py "/path/to/coherent-clinical-data-csv"
```

The second command builds the entire database. Stop any running server before rebuilding on Windows. Keep the generated key private and retain it between imports for stable pseudonyms.

### Start the dashboard

```sh
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn api:app --host 127.0.0.1 --port 8000 --no-access-log
```

Open the [dashboard](http://127.0.0.1:8000/) or [interactive API](http://127.0.0.1:8000/docs). The API can run independently of the frontend build.

### Verify the result

```sh
python verify.py "/path/to/coherent-clinical-data-csv"
python demo.py "/path/to/coherent-clinical-data-csv"
```

The verifier checks all four stages. The demo runs rejection, privacy and swap tests on temporary copies. Use the unmodified official files for verification.

### Run tests without patient files

```sh
python -m unittest -v
npm --prefix frontend ci
npm --prefix frontend test
```

## How the system works

| Component | Responsibility |
| --- | --- |
| [Pipeline](pipeline.py) | Streams CSVs into SQLite, validates references, shifts dates and records rejected rows. |
| [Normalization](normalization.py) | Maps product descriptions to generic ingredients. A [unit dictionary](lab_units.json) prevents a bad first row from setting the unit for a known test. |
| [API](api.py) | FastAPI serves read-only aggregate queries and the compiled React dashboard. |
| [Verifier](verify.py) | Compares raw Python calculations with SQL results using pseudonyms in memory. |
| [Frontend](frontend/src) | React and TypeScript render the cohort funnel, import audit, query builder and privacy checks. |

The official import processed **1,891,032 rows**, rejected **1,249 duplicate observations** and cleared **70 inconsistent prescription end dates** while preserving valid starts. All 371,210 prescription rows matched at least one generic ingredient.

## Privacy and limitations

- Names and addresses are discarded. Patient references become keyed pseudonyms. A separate keyed offset moves each patient’s dates together, preserving time intervals.
- Counts below ten are withheld, including zero. The summary is withheld if fewer than ten patients were imported.
- Overlapping queries can still reveal small differences. A shared deployment would need controls across query histories and complementary results. This prototype has no authentication and is intended for local synthetic-data use only.
- The vocabulary targets this extract. It is not a comprehensive drug terminology service. The research result is descriptive and does not establish a treatment effect.

## Attribution

The synthetic extract was supplied by Dumroo from the MITRE Coherent Data Set under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). ClinTrace filters, normalizes, pseudonymizes, shifts and aggregates the records locally. Source records, generated databases and private keys are excluded.

See the [development log](AI_LOG.md) and [frontend AI log](frontend/AI_LOG.md) for verification findings and corrections.
