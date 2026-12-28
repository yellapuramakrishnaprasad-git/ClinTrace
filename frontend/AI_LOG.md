# ClinTrace Frontend — AI Log

**Agent:** Antigravity (Lead Frontend Engineer)  
**Branch:** `antigravity-ui`  
**Scope:** Exclusively `frontend/` (no edits to backend files, shared contracts, or root config)

---

## 1. What Was Implemented

Built the complete ClinTrace frontend in React 19, TypeScript (strict), Vite 6, Tailwind CSS v4, Recharts 2, and Lucide React:

- **API Layer & Strict Contract Types** (`src/types/api.ts`, `src/services/api.ts`, `src/utils/format.ts`):
  - Strictly mirrors `API_CONTRACT.md` using relative `/api` URLs proxied to `http://127.0.0.1:8000` in dev/preview.
  - Runtime schema validation on `GET /api/summary` responses.
  - Treats `null` cohort counts as **Suppressed (<10)** everywhere — never displayed as `0`, and suppresses derived percentages/deltas when either endpoint is `null` to prevent back-calculation.
  - Handles `POST /api/count` HTTP `200`, `403`, `422`, and offline/network errors explicitly.
  - Copies `summary.json` into `src/data/demoSummary.json` strictly for an **explicitly toggled Demo Mode** — never used as a silent fallback when `/api/summary` fails.
- **5 Complete Responsive Views**:
  1. **Overview Dashboard** (`src/views/OverviewView.tsx`): KPI cards (total records processed, patients loaded, rejected records incl. duplicates, data acceptance rate), prominent official research result card, Source File Distribution BarChart with Linear/Log Scale toggle, Cohort Snapshot, and quick navigation cards.
  2. **Data Quality** (`src/views/DataQualityView.tsx`): Data-source attribution pill, KPI strip, Accepted vs. Rejected stacked BarChart with Row Counts / Normalized % toggle, Rejection Rate (%) chart, accessible File-by-File table, and explicit disclosure that per-reason rejection sub-categories are not returned by `/api/summary`.
  3. **Research Explorer** (`src/views/ResearchExplorerView.tsx`): Verbatim official research question, interactive cumulative cohort funnel (clickable/keyboard-accessible stage list + Stage Inspector Panel + comparative BarChart), and safe withholding of ratios/exclusions whenever a stage is `null`.
  4. **Secure Query Builder** (`src/views/QueryBuilderView.tsx`): Mode tabs for `diagnosis`, `drug`, and `lab` (`above`) matching `API_CONTRACT.md` payloads exactly, quick presets (including official refusal probe `999999999999`), live JSON payload preview with copy button, distinct `200`/`403`/`422`/offline result cards, and session query log.
  5. **Privacy Demo** (`src/views/PrivacyDemoView.tsx`): Three live `POST /api/count` contract probes (official refusal `403`, valid aggregate `200`, malformed payload `422`), interactive `k < 10` policy illustration slider (explicitly labeled non-live), and an honest 3-column Privacy Architecture Matrix distinguishing active, backend-owned, and unimplemented protections.
- **UX & Accessibility**: Loading skeletons, offline error screen with Retry and explicit Demo Mode toggle, persistent live/demo/offline status banner, responsive sidebar + mobile navigation drawer, keyboard focus outlines, ARIA landmarks/labels, and `prefers-reduced-motion` support.
- **Automated Tests** (`src/__tests__/contract.test.ts`): 7 Vitest tests covering fixture validation, malformed payload rejection, `null` suppression formatting (never `0`), KPI math, request payload validation, HTTP `200`/`403`/`422` mapping, and offline error surfacing.

---

## 2. What AI Got Wrong (Caught During Verification)

1. **Silent no-op `typecheck` script & unused imports**:
   - Initially wrote `"typecheck": "tsc --noEmit"` pointing at the root project-references `tsconfig.json` (which contains `"files": []`). It exited `0` without actually checking `src/`.
   - When `tsc -b` ran during `npm run build`, it caught two unused imports (`React` in `src/App.tsx` and `Filter` in `src/views/OverviewView.tsx`).
2. **Duplicate rounded X-axis ticks on small rejection rates**:
   - Visual QA on live data (`0%–0.08%` rejection rates across the 4 CSV files) revealed `Rejection Rate by File (%)` formatted X-axis ticks to 1 decimal place, producing duplicate labels (`0.0%`, `0.0%`, `0.1%`, `0.1%`).
3. **Auto-skipped / overlapping mobile chart labels**:
   - First visual QA at `390x844` caught Recharts hiding alternating X-axis labels (`Patients`, `Medications`) on the Overview `Source File Distribution` chart.
   - Adding `interval={0}` showed all 4 labels, but follow-up QA at `390x844` caught `Conditions`/`Medications`/`Observations` colliding by 6–13px horizontally. Fixed by rotating mobile ticks (`-28°`, `textAnchor="end"`, `height={56}`) via `matchMedia('(max-width: 639px)')` while keeping desktop labels horizontal.
4. **Extended `/api/summary.quality` initially stripped by strict validator**:
   - First implementation of `validateSummaryResponse()` returned only `{ files, cohort }`. When Codex added `quality` (`mapped_drugs`, `unmapped_drugs`, `separate_unit`, `unit_alias`, `mass_converted`), updated types, runtime validator, Overview Highlights strip, and Data Quality cards to validate and render them dynamically without inventing values in Demo Mode.
4. **Desktop horizontal scrollbar on malformed payload code snippet**:
   - Visual QA at `1440x900` caught a slight horizontal overflow inside the `Malformed Payload Probe` `<pre>` block in `PrivacyDemoView`.
5. **Initial shell command assumed workspace sandbox access**:
   - First directory/Git check ran inside the default sandbox, which denied access to the external worktree path (`ClinTrace-UI`). Re-ran cleanly against the existing worktree outside the sandbox.

---

## 3. What Was Corrected

- Updated `frontend/package.json` `typecheck` script to `tsc -p tsconfig.app.json --noEmit` and removed unused imports in `src/App.tsx` and `src/views/OverviewView.tsx`.
- Updated `DataQualityView.tsx` Rejection Rate X-axis to use `tickCount={4}` and precision-aware formatting (`0%`, `0.02%` below `1%`, `0.1%` steps above).
- Updated `OverviewView.tsx` Source File Distribution X-axis with `interval={0}` and `fontSize: 11` so all four file labels render cleanly on mobile.
- Updated `PrivacyDemoView.tsx` probe payload `<pre>` blocks to use `whitespace-pre-wrap break-words` so no horizontal scrollbar appears.

---

## 4. Remaining Limitations (Disclosed Honestly)

- **Granular rejection reasons unavailable via API**: `/api/summary` currently returns total `rows` and combined `rejected` (incl. duplicates) per file. The UI intentionally does **not** fabricate counts for duplicates vs. blank values vs. orphan IDs vs. unit errors.
- **Unimplemented advanced privacy controls**: Multi-query differencing/composition attack blocking, differential privacy noise, and user authentication/RBAC are **not** active and are explicitly disclosed in `PrivacyDemoView`.
- **Bundle size advisory**: Production JS chunk is ~721 KB minified (~203 KB gzipped) because Recharts is bundled in a single chunk. Acceptable for a local FastAPI-served app; dynamic imports can split it later if desired.
- **Recharts deprecation notice**: `npm install` installed `recharts@2.15.4` (2.x maintenance warning recommending v3). Tested cleanly with React 19 and zero runtime errors.
- **React StrictMode dev abort**: In `npm run dev`, React StrictMode double-mounts `useEffect`, causing one benign aborted `GET /api/summary` request before the active request completes. Does not occur in production builds (`vite build`).
- **Live lab query latency observation**: During live QA against `http://127.0.0.1:8000`, `POST /api/count` for `lab 4548-4 > 5.7` took ~3,981 ms (compared to 23–113 ms for diagnosis/drug/refusal probes), reflecting the ~1.48M-row observations table scan. The UI handles this gracefully with a loading spinner and disabled submit button.

---

## 5. Integration Instructions for Codex

1. FastAPI should serve static files from `frontend/dist` (with SPA fallback to `frontend/dist/index.html` for non-`/api` routes, though all navigation is client-side state without custom URL paths).
2. Keep `GET /api/summary` and `POST /api/count` matching `API_CONTRACT.md` exactly:
   - `GET /api/summary` -> `{ files: [...], cohort: [...] }` (`null` for suppressed `<10` cohort counts).
   - `POST /api/count` -> `200 {"count": N}`, `403 {"detail": "Count suppressed"}` (including `0`), or `422` for invalid payloads.
3. Optional enhancement (not required by contract): if a future endpoint exposes per-reason rejection counts (e.g., duplicates vs. orphans vs. invalid dates vs. wrong units), the Data Quality view can display a detailed breakdown table without changing the rest of the layout.
4. No frontend environment variables or API keys are required.
