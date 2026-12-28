import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  FlaskConical,
  Play,
  RefreshCw,
  ServerOff,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  postCountQuery,
  validateCountRequestPayload,
} from '../services/api';
import type {
  CountQueryOutcome,
  CountRequest,
  DataSourceMode,
  QueryHistoryEntry,
} from '../types/api';
import { formatInt } from '../utils/format';

interface QueryBuilderViewProps {
  mode: DataSourceMode;
  history: QueryHistoryEntry[];
  onRecordHistory: (entry: QueryHistoryEntry) => void;
  onClearHistory: () => void;
}

type QueryKind = CountRequest['kind'];

interface PresetItem {
  label: string;
  request: CountRequest;
  note: string;
}

const PRESETS: PresetItem[] = [
  {
    label: 'Type 2 Diabetes (44054006)',
    request: { kind: 'diagnosis', code: '44054006' },
    note: 'SNOMED diagnosis',
  },
  {
    label: 'Metformin',
    request: { kind: 'drug', code: 'metformin' },
    note: 'Generic drug name',
  },
  {
    label: 'HbA1c > 5.7%',
    request: { kind: 'lab', code: '4548-4', above: 5.7 },
    note: 'LOINC 4548-4 (%)',
  },
  {
    label: 'HbA1c > 6.5%',
    request: { kind: 'lab', code: '4548-4', above: 6.5 },
    note: 'Elevated threshold',
  },
  {
    label: 'Refusal Probe (999999999999)',
    request: { kind: 'diagnosis', code: '999999999999' },
    note: 'Triggers HTTP 403',
  },
];

export const QueryBuilderView: React.FC<QueryBuilderViewProps> = ({
  mode,
  history,
  onRecordHistory,
  onClearHistory,
}) => {
  const [kind, setKind] = useState<QueryKind>('diagnosis');
  const [code, setCode] = useState<string>('44054006');
  const [aboveText, setAboveText] = useState<string>('5.7');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [latestOutcome, setLatestOutcome] = useState<CountQueryOutcome | null>(null);
  const [copied, setCopied] = useState(false);

  const builtRequest = useMemo<CountRequest>(() => {
    if (kind === 'diagnosis') {
      return { kind: 'diagnosis', code: code.trim() };
    }
    if (kind === 'drug') {
      return { kind: 'drug', code: code.trim().toLowerCase() };
    }
    const parsedAbove = aboveText.trim() ? Number(aboveText) : NaN;
    return {
      kind: 'lab',
      code: code.trim(),
      above: parsedAbove,
    };
  }, [kind, code, aboveText]);

  const jsonPreview = useMemo(() => {
    if (kind === 'lab' && (!aboveText.trim() || !Number.isFinite(Number(aboveText)))) {
      return JSON.stringify({ kind: 'lab', code: code.trim(), above: aboveText }, null, 2);
    }
    return JSON.stringify(builtRequest, null, 2);
  }, [builtRequest, kind, code, aboveText]);

  const handleKindChange = (nextKind: QueryKind) => {
    setKind(nextKind);
    setValidationError(null);
    if (nextKind === 'diagnosis') {
      setCode('44054006');
    } else if (nextKind === 'drug') {
      setCode('metformin');
    } else {
      setCode('4548-4');
      setAboveText('5.7');
    }
  };

  const applyPreset = (preset: PresetItem) => {
    setValidationError(null);
    setKind(preset.request.kind);
    setCode(preset.request.code);
    if (preset.request.kind === 'lab') {
      setAboveText(String(preset.request.above));
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonPreview);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const err = validateCountRequestPayload(builtRequest);
    if (err) {
      setValidationError(err);
      return;
    }

    setSubmitting(true);
    const outcome = await postCountQuery(builtRequest);
    setSubmitting(false);
    setLatestOutcome(outcome);

    onRecordHistory({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      request: builtRequest,
      outcome,
    });
  };

  return (
    <div className="space-y-6 view-enter">
      {/* Demo / Offline Notice */}
      {(mode === 'demo' || mode === 'offline') && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950"
        >
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Live backend required for aggregate queries:</strong> ClinTrace never fabricates{' '}
            <code className="font-mono">POST /api/count</code> results from the fictional fixture. Submitting below will call the real{' '}
            <code className="font-mono">/api/count</code> endpoint on this server and show an explicit error if FastAPI is unreachable.
          </p>
        </div>
      )}

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Builder */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
          <h2 className="font-display text-base font-bold text-navy-900">
            Build Aggregate Query
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Strictly adheres to <code className="font-mono">POST /api/count</code> in{' '}
            <code className="font-mono">API_CONTRACT.md</code>. Returns unique patient counts only.
          </p>

          {/* Quick Presets */}
          <div className="mt-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Quick Presets
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-900 cursor-pointer"
                  title={preset.note}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            {/* Kind Selector */}
            <fieldset>
              <legend className="text-xs font-semibold text-navy-900">Query Type</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'diagnosis', title: 'Diagnosis', sub: 'SNOMED code' },
                    { id: 'drug', title: 'Drug', sub: 'Generic name' },
                    { id: 'lab', title: 'Lab Test', sub: 'LOINC + > above' },
                  ] as const
                ).map((option) => {
                  const active = kind === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleKindChange(option.id)}
                      aria-pressed={active}
                      className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-teal-500 bg-teal-50/80 ring-1 ring-teal-200'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-navy-900">
                        {option.title}
                      </span>
                      <span className="block text-[11px] text-slate-500">{option.sub}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Code Input */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className={kind === 'lab' ? 'sm:col-span-7' : 'sm:col-span-12'}>
                <label
                  htmlFor="query-code-input"
                  className="block text-xs font-semibold text-navy-900"
                >
                  {kind === 'diagnosis'
                    ? 'Diagnosis SNOMED Code'
                    : kind === 'drug'
                    ? 'Generic Drug Name'
                    : 'Laboratory LOINC Code'}
                </label>
                <input
                  id="query-code-input"
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setValidationError(null);
                  }}
                  placeholder={
                    kind === 'diagnosis'
                      ? 'e.g., 44054006'
                      : kind === 'drug'
                      ? 'e.g., metformin'
                      : 'e.g., 4548-4'
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-navy-900 shadow-2xs transition placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  {kind === 'diagnosis'
                    ? 'Example: 44054006 for Diabetes, or 999999999999 to demonstrate HTTP 403 suppression.'
                    : kind === 'drug'
                    ? 'Lowercase generic drug name normalized by the backend pipeline (e.g., metformin).'
                    : 'Example: 4548-4 for Hemoglobin A1c in normalized % units.'}
                </p>
              </div>

              {kind === 'lab' && (
                <div className="sm:col-span-5">
                  <label
                    htmlFor="query-above-input"
                    className="block text-xs font-semibold text-navy-900"
                  >
                    Strictly Above (&gt;) {code.trim() === "4548-4" && "(%)"}
                  </label>
                  <input
                    id="query-above-input"
                    type="number"
                    step="any"
                    value={aboveText}
                    onChange={(e) => {
                      setAboveText(e.target.value);
                      setValidationError(null);
                    }}
                    placeholder="5.7"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-navy-900 shadow-2xs transition placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Patients with any reading above this threshold qualify. This query does not apply the diabetes, age or prescription filters in Research Explorer.
                  </p>
                </div>
              )}
            </div>

            {validationError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {validationError}
              </div>
            )}

            {/* Exact Payload Preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-slate-100">
              <div className="flex items-center justify-between gap-2 pb-2">
                <span className="font-mono text-[11px] text-teal-300">
                  POST /api/count
                </span>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-slate-700 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy JSON
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-100">
                {jsonPreview}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
                No individual patient rows or IDs are ever returned.
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Querying…
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Run Aggregate Query
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Response Panel */}
        <section
          aria-label="Query response"
          aria-live="polite"
          className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5"
        >
          <h2 className="font-display text-base font-bold text-navy-900">API Response</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Displays HTTP 200 counts, HTTP 403 privacy refusals, or HTTP 422 validation errors
          </p>

          <div className="mt-5 flex-1">
            {latestOutcome && (
              <div className="mb-3 break-words rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                Last submitted {latestOutcome.request.kind} &middot; {latestOutcome.request.code}
                {latestOutcome.request.kind === 'lab' && <> &gt; {latestOutcome.request.above}</>}
              </div>
            )}
            {!latestOutcome && (
              <div className="flex h-full min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
                <ShieldAlert className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-slate-800">Ready to Query</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                  Choose a preset or enter a SNOMED code, generic drug name, or LOINC lab threshold and click Run Aggregate Query.
                </p>
              </div>
            )}

            {latestOutcome?.status === 'success' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-900">
                    HTTP 200 OK
                  </span>
                  <span className="text-[11px] text-emerald-800 tabular-nums">
                    {latestOutcome.latencyMs} ms
                  </span>
                </div>
                <p className="mt-4 text-xs font-semibold tracking-wider text-emerald-900 uppercase">
                  Matching Unique Patients
                </p>
                <p className="mt-1 font-display text-5xl font-bold tracking-tight text-navy-900 tabular-nums">
                  {formatInt(latestOutcome.count)}
                </p>
                <p className="mt-2 text-xs text-emerald-900/90">
                  Aggregate count meets the minimum disclosure threshold (≥ 10 patients).
                </p>
                <pre className="mt-4 rounded-lg bg-slate-900 p-3 font-mono text-xs text-emerald-300">
                  {JSON.stringify({ count: latestOutcome.count }, null, 2)}
                </pre>
              </div>
            )}

            {latestOutcome?.status === 'suppressed' && (
              <div className="rounded-xl border border-teal-300 bg-teal-50/80 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-950">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    HTTP 403 Refused
                  </span>
                  <span className="text-[11px] text-teal-800 tabular-nums">
                    {latestOutcome.latencyMs} ms
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-navy-900">
                  {latestOutcome.detail}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  The API refused to disclose this count because it is under 10 patients (including zero).
                  Suppressing zero identically to 1–9 prevents confirming whether a rare condition exists in the dataset.
                </p>
                <pre className="mt-4 rounded-lg bg-slate-900 p-3 font-mono text-xs text-teal-300">
                  {JSON.stringify({ detail: latestOutcome.detail }, null, 2)}
                </pre>
              </div>
            )}

            {latestOutcome?.status === 'invalid' && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-950">
                    HTTP 422 Invalid Request
                  </span>
                  <span className="text-[11px] text-amber-800 tabular-nums">
                    {latestOutcome.latencyMs} ms
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-navy-900">
                  Request Rejected by Schema Validator
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-amber-950">
                  {latestOutcome.detail}
                </p>
              </div>
            )}

            {latestOutcome?.status === 'error' && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-900">
                    <ServerOff className="h-3.5 w-3.5" aria-hidden="true" />
                    {latestOutcome.httpStatus ? `HTTP ${latestOutcome.httpStatus}` : 'API Unreachable'}
                  </span>
                  <span className="text-[11px] text-rose-800 tabular-nums">
                    {latestOutcome.latencyMs} ms
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-rose-950">Query Failed</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-rose-900">
                  {latestOutcome.detail}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Session Query History */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-6 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold text-navy-900">
              Session Query Log ({history.length})
            </h2>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-rose-700 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="px-6 py-8 text-center text-xs text-slate-500">
            No aggregate queries executed in this session yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3">Time</th>
                  <th className="px-6 py-3">Kind</th>
                  <th className="px-6 py-3">Criteria</th>
                  <th className="px-6 py-3">HTTP</th>
                  <th className="px-6 py-3 text-right">Aggregate Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {history.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-6 py-3 text-slate-500">{entry.timestamp}</td>
                    <td className="whitespace-nowrap px-6 py-3 font-medium capitalize text-navy-900">
                      {entry.request.kind}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 font-mono text-slate-700">
                      {entry.request.kind === 'lab'
                        ? `${entry.request.code} > ${entry.request.above}`
                        : entry.request.code}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 font-mono">
                      {entry.outcome.httpStatus ?? 'ERR'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right font-semibold">
                      {entry.outcome.status === 'success' && (
                        <span className="text-emerald-700">{formatInt(entry.outcome.count)} patients</span>
                      )}
                      {entry.outcome.status === 'suppressed' && (
                        <span className="text-teal-800">Suppressed (&lt;10)</span>
                      )}
                      {entry.outcome.status === 'invalid' && (
                        <span className="text-amber-800">Invalid (422)</span>
                      )}
                      {entry.outcome.status === 'error' && (
                        <span className="text-rose-700">Error</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
