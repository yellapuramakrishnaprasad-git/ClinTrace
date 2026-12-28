import demoSummaryFixture from '../data/demoSummary.json';
import type {
  CohortStage,
  CountErrorDetail,
  CountQueryOutcome,
  CountRequest,
  FileSummary,
  QualityMetrics,
  SummaryResponse,
} from '../types/api';
import { formatErrorDetail } from '../utils/format';

/**
 * All API calls strictly use relative /api URLs per API_CONTRACT.md.
 * In development, Vite proxies /api to http://127.0.0.1:8000.
 * In production, FastAPI serves frontend/dist directly alongside /api.
 */

function releasable(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 10;
}

function isValidFileSummary(value: unknown): value is FileSummary {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.name === 'string' &&
    typeof candidate.rows === 'number' &&
    Number.isFinite(candidate.rows) &&
    candidate.rows >= 0 &&
    typeof candidate.rejected === 'number' &&
    Number.isFinite(candidate.rejected) &&
    candidate.rejected >= 0 && candidate.rejected <= candidate.rows &&
    (candidate.rules === undefined || isValidQualityMetrics(candidate.rules)) &&
    (candidate.reasons === undefined || isValidQualityMetrics(candidate.reasons))
  );
}

function isValidCohortStage(value: unknown): value is CohortStage {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const countValid =
    candidate.count === null ||
    releasable(candidate.count);
  return typeof candidate.stage === 'string' && countValid;
}

function isValidQualityMetrics(value: unknown): value is QualityMetrics {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every(
    (entry) => typeof entry === 'number' && Number.isFinite(entry) && entry >= 0
  );
}

export function validateSummaryResponse(payload: unknown): SummaryResponse {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Backend returned a malformed summary payload (expected JSON object).');
  }
  const obj = payload as Record<string, unknown>;
  if (!Array.isArray(obj.files) || !Array.isArray(obj.cohort)) {
    throw new Error('Backend summary response is missing required "files" or "cohort" arrays.');
  }
  if (!obj.files.every(isValidFileSummary)) {
    throw new Error('One or more entries in "files" failed schema validation.');
  }
  if (!obj.cohort.every(isValidCohortStage)) {
    throw new Error('One or more entries in "cohort" failed schema validation.');
  }
  if (obj.quality !== undefined && !isValidQualityMetrics(obj.quality)) {
    throw new Error('The optional "quality" field in /api/summary failed schema validation.');
  }
  return {
    files: obj.files,
    cohort: obj.cohort,
    ...(obj.quality !== undefined ? { quality: obj.quality as QualityMetrics } : {}),
  };
}

export function getDemoSummaryFixture(): SummaryResponse {
  return validateSummaryResponse(demoSummaryFixture);
}

export async function fetchSummary(signal?: AbortSignal): Promise<SummaryResponse> {
  const response = await fetch('/api/summary', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status} ${response.statusText || 'Error'}`;
    try {
      const body = (await response.json()) as CountErrorDetail;
      detail = formatErrorDetail(body.detail, detail);
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(`Failed to load /api/summary: ${detail}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Backend /api/summary did not return JSON. Verify the FastAPI server is running on http://127.0.0.1:8000.'
    );
  }

  const json: unknown = await response.json();
  return validateSummaryResponse(json);
}

export function validateCountRequestPayload(request: CountRequest): string | null {
  if (request.kind === 'diagnosis') {
    if (!request.code.trim()) {
      return 'Diagnosis SNOMED code is required (e.g., 44054006).';
    }
    return null;
  }
  if (request.kind === 'drug') {
    if (!request.code.trim()) {
      return 'Generic drug name is required (e.g., metformin).';
    }
    return null;
  }
  if (request.kind === 'lab') {
    if (!request.code.trim()) {
      return 'Lab LOINC code is required (e.g., 4548-4).';
    }
    if (typeof request.above !== 'number' || !Number.isFinite(request.above)) {
      return 'Numeric threshold ("above") is required for laboratory queries.';
    }
    return null;
  }
  return 'Unsupported query kind.';
}

export async function postCountQuery(
  request: CountRequest,
  signal?: AbortSignal
): Promise<CountQueryOutcome> {
  const startedAt = performance.now();

  try {
    const response = await fetch('/api/count', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(request),
      signal,
    });

    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (response.status === 200) {
      if (
        body &&
        typeof body === 'object' &&
        'count' in body &&
        typeof (body as { count: unknown }).count === 'number' &&
        releasable(body.count)
      ) {
        return {
          status: 'success',
          httpStatus: 200,
          count: (body as { count: number }).count,
          request,
          latencyMs,
        };
      }
      return {
        status: 'error',
        httpStatus: 200,
        detail: 'Backend returned HTTP 200 without a releasable count.',
        request,
        latencyMs,
      };
    }

    if (response.status === 403) {
      const detail =
        body && typeof body === 'object' && 'detail' in body
          ? formatErrorDetail((body as CountErrorDetail).detail, 'Count suppressed')
          : 'Count suppressed';
      return {
        status: 'suppressed',
        httpStatus: 403,
        detail,
        request,
        latencyMs,
      };
    }

    if (response.status === 422) {
      const detail =
        body && typeof body === 'object' && 'detail' in body
          ? formatErrorDetail((body as CountErrorDetail).detail, 'Invalid query parameters.')
          : 'Invalid query parameters.';
      return {
        status: 'invalid',
        httpStatus: 422,
        detail,
        request,
        latencyMs,
      };
    }

    const detail =
      body && typeof body === 'object' && 'detail' in body
        ? formatErrorDetail((body as CountErrorDetail).detail, `Unexpected HTTP ${response.status}`)
        : `Unexpected HTTP ${response.status} ${response.statusText || ''}`.trim();

    return {
      status: 'error',
      httpStatus: response.status,
      detail,
      request,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    const message =
      err instanceof Error ? err.message : 'Network error while reaching POST /api/count.';
    return {
      status: 'error',
      httpStatus: null,
      detail: `Could not reach backend API (${message}). Ensure FastAPI is running on http://127.0.0.1:8000.`,
      request,
      latencyMs,
    };
  }
}

export async function postRawCountPayload(
  rawBody: unknown,
  displayRequest: CountRequest,
  signal?: AbortSignal
): Promise<CountQueryOutcome> {
  const startedAt = performance.now();
  try {
    const response = await fetch('/api/count', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(rawBody),
      signal,
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (response.status === 422) {
      const detail =
        body && typeof body === 'object' && 'detail' in body
          ? formatErrorDetail((body as CountErrorDetail).detail, 'Validation failed (422).')
          : 'Validation failed (422).';
      return { status: 'invalid', httpStatus: 422, detail, request: displayRequest, latencyMs };
    }
    if (response.status === 403) {
      const detail =
        body && typeof body === 'object' && 'detail' in body
          ? formatErrorDetail((body as CountErrorDetail).detail, 'Count suppressed')
          : 'Count suppressed';
      return { status: 'suppressed', httpStatus: 403, detail, request: displayRequest, latencyMs };
    }
    if (response.status === 200 && body && typeof body === 'object' && 'count' in body && releasable(body.count)) {
      return {
        status: 'success',
        httpStatus: 200,
        count: (body as { count: number }).count,
        request: displayRequest,
        latencyMs,
      };
    }
    return {
      status: 'error',
      httpStatus: response.status,
      detail: `Unexpected HTTP ${response.status}`,
      request: displayRequest,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    const message = err instanceof Error ? err.message : 'Network error.';
    return {
      status: 'error',
      httpStatus: null,
      detail: `Could not reach backend API (${message}).`,
      request: displayRequest,
      latencyMs,
    };
  }
}

export const OFFICIAL_REFUSAL_DEMO_REQUEST: CountRequest = {
  kind: 'diagnosis',
  code: '999999999999',
};
