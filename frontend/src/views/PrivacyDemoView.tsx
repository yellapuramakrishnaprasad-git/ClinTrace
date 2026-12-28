import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  OFFICIAL_REFUSAL_DEMO_REQUEST,
  postCountQuery,
  postRawCountPayload,
} from '../services/api';
import type { CountQueryOutcome, QueryHistoryEntry } from '../types/api';
import { formatInt } from '../utils/format';

interface PrivacyDemoViewProps {
  onRecordHistory: (entry: QueryHistoryEntry) => void;
}

type ProbeId = 'refusal' | 'safe' | 'invalid';

export const PrivacyDemoView: React.FC<PrivacyDemoViewProps> = ({ onRecordHistory }) => {
  const [simulatedCount, setSimulatedCount] = useState<number>(6);
  const [runningProbe, setRunningProbe] = useState<ProbeId | null>(null);
  const [probeResults, setProbeResults] = useState<Partial<Record<ProbeId, CountQueryOutcome>>>({});

  const runProbe = async (id: ProbeId) => {
    setRunningProbe(id);
    let outcome: CountQueryOutcome;

    if (id === 'refusal') {
      outcome = await postCountQuery(OFFICIAL_REFUSAL_DEMO_REQUEST);
    } else if (id === 'safe') {
      outcome = await postCountQuery({ kind: 'diagnosis', code: '44054006' });
    } else {
      outcome = await postRawCountPayload(
        { kind: 'lab', code: '4548-4', above: 'not-a-number' },
        { kind: 'lab', code: '4548-4', above: Number.NaN }
      );
    }

    setProbeResults((prev) => ({ ...prev, [id]: outcome }));
    setRunningProbe(null);

    if (id !== 'invalid') {
      onRecordHistory({
        id: `${Date.now()}-${id}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        request: outcome.request,
        outcome,
      });
    }
  };

  const simSuppressed = simulatedCount < 10;

  return (
    <div className="space-y-6 view-enter">
      {/* Live API Refusal & Safety Probes */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-navy-900">
              Live Privacy Refusal Probes
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Send real contract requests to <code className="font-mono">POST /api/count</code> and inspect how the backend enforces privacy and input validation.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            <Lock className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Threshold: k ≥ 10
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {(
            [
              {
                id: 'refusal' as ProbeId,
                title: 'Official Refusal Probe',
                badge: 'Expects 403',
                badgeStyle: 'bg-teal-50 text-teal-900 border-teal-200',
                payload: '{"kind":"diagnosis","code":"999999999999"}',
                desc: 'Unknown diagnosis code yields 0 matching patients, which must be suppressed identically to 1–9.',
              },
              {
                id: 'safe' as ProbeId,
                title: 'Valid Aggregate Probe',
                badge: 'Expects 200',
                badgeStyle: 'bg-emerald-50 text-emerald-900 border-emerald-200',
                payload: '{"kind":"diagnosis","code":"44054006"}',
                desc: 'Broad Type 2 diabetes cohort query returns an aggregate unique patient count only.',
              },
              {
                id: 'invalid' as ProbeId,
                title: 'Malformed Payload Probe',
                badge: 'Expects 422',
                badgeStyle: 'bg-amber-50 text-amber-900 border-amber-200',
                payload: '{"kind":"lab","code":"4548-4","above":"not-a-number"}',
                desc: 'Verifies non-numeric lab thresholds are rejected instead of silently coerced.',
              },
            ] as const
          ).map((probe) => {
            const result = probeResults[probe.id];
            const isRunning = runningProbe === probe.id;
            return (
              <div
                key={probe.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-navy-900">{probe.title}</h3>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${probe.badgeStyle}`}
                  >
                    {probe.badge}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{probe.desc}</p>
                <pre className="mt-3 rounded-lg bg-slate-900 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-slate-100 whitespace-pre-wrap break-words">
                  {probe.payload}
                </pre>

                <button
                  type="button"
                  onClick={() => runProbe(probe.id)}
                  disabled={runningProbe !== null}
                  className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-50 cursor-pointer"
                >
                  {isRunning ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Sending…
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Run Live Probe
                    </>
                  )}
                </button>

                {result && (
                  <div
                    role="status"
                    className={`mt-3 rounded-lg border p-2.5 text-xs ${
                      result.status === 'suppressed'
                        ? 'border-teal-300 bg-teal-50 text-teal-950'
                        : result.status === 'success'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                        : result.status === 'invalid'
                        ? 'border-amber-300 bg-amber-50 text-amber-950'
                        : 'border-rose-300 bg-rose-50 text-rose-950'
                    }`}
                  >
                    <p className="font-mono text-[11px] font-bold">
                      {result.httpStatus ? `HTTP ${result.httpStatus}` : 'Network Error'} · {result.latencyMs}ms
                    </p>
                    <p className="mt-0.5 font-medium">
                      {result.status === 'success'
                        ? `{"count": ${formatInt(result.count)}}`
                        : result.detail}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Small-Count Policy Simulator */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-navy-900">
              Small-Count Suppression Policy Illustration
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Adjust a hypothetical matching patient count to see how the <code className="font-mono">k &lt; 10</code> rule behaves.
            </p>
          </div>
          <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
            Interactive Policy Illustration — Not Live Patient Data
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="flex items-center justify-between">
              <label htmlFor="k-slider" className="text-xs font-semibold text-navy-900">
                Hypothetical matching cohort size
              </label>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-sm font-bold text-navy-900 tabular-nums">
                n = {simulatedCount}
              </span>
            </div>
            <input
              id="k-slider"
              type="range"
              min={0}
              max={25}
              step={1}
              value={simulatedCount}
              onChange={(e) => setSimulatedCount(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-teal-600"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400">
              <span>0 (empty)</span>
              <span className="font-semibold text-teal-700">9 → 10 cutoff</span>
              <span>25</span>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-600">
              <strong>Why suppress 0 identically to 1–9?</strong> If the API returned{' '}
              <code className="font-mono">{"{\"count\": 0}"}</code> for empty groups and refused{' '}
              <code className="font-mono">1–9</code>, an attacker would immediately know that any refused query has at least 1 real matching patient. Returning HTTP <code className="font-mono">403 Count suppressed</code> for all counts 0–9 closes that leakage channel.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div
              className={`rounded-xl border p-5 transition-colors ${
                simSuppressed
                  ? 'border-teal-300 bg-teal-50/70'
                  : 'border-emerald-300 bg-emerald-50/70'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {simSuppressed ? (
                  <EyeOff className="h-5 w-5 text-teal-800" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                )}
                <p className="font-mono text-xs font-bold uppercase text-navy-900">
                  {simSuppressed ? 'HTTP 403 Forbidden' : 'HTTP 200 OK'}
                </p>
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-navy-900">
                {simSuppressed ? 'Count suppressed' : `${simulatedCount} unique patients`}
              </p>
              <p className="mt-1 text-xs text-slate-700">
                {simSuppressed
                  ? 'In GET /api/summary, this stage appears as null and is displayed as "Suppressed (<10)" — never zero.'
                  : 'Cohort meets the minimum k ≥ 10 disclosure policy and can be safely returned as an aggregate.'}
              </p>
              <pre className="mt-3 rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100">
                {simSuppressed
                  ? JSON.stringify({ detail: 'Count suppressed' }, null, 2)
                  : JSON.stringify({ count: simulatedCount }, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Honest Privacy Mechanism Matrix */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <article className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
            <h3 className="text-sm font-bold text-navy-900">Active in Frontend + Contract</h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
            <li>• Aggregate patient counts only — zero individual record views or downloads.</li>
            <li>• Small-count suppression (<code className="font-mono">&lt;10</code> including 0) rendered as <code className="font-mono">Suppressed (&lt;10)</code>, never zero.</li>
            <li>• Explicit separation between live backend data and fictional <code className="font-mono">summary.json</code> demo fixture.</li>
            <li>• Local API with no patient record upload route.</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-sky-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-sky-800">
            <ShieldAlert className="h-4.5 w-4.5" aria-hidden="true" />
            <h3 className="text-sm font-bold text-navy-900">Pipeline protections</h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
            <li>• Discarding names and addresses, replacing patient IDs and shifting dates consistently per patient.</li>
            <li>• Enforcing HTTP <code className="font-mono">403</code> suppression and HTTP <code className="font-mono">422</code> validation on <code className="font-mono">POST /api/count</code>.</li>
            <li>• Recording rejected and duplicate rows during CSV normalization.</li>
            <li>• Normalizing dates, generic drug names, and lab units before querying.</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <XCircle className="h-4.5 w-4.5 text-slate-500" aria-hidden="true" />
            <h3 className="text-sm font-bold text-navy-900">Limits of this demo</h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
            <li className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
              <span>Multi-query differencing / composition attack blocking is <strong>not</strong> enforced here.</span>
            </li>
            <li>• Differential privacy noise injection is not applied to returned counts.</li>
            <li>• Role-based authentication / RBAC is intentionally omitted for this local research demo.</li>
          </ul>
        </article>
      </section>
    </div>
  );
};
