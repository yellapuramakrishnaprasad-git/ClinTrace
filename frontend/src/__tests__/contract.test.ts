import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  getDemoSummaryFixture,
  postCountQuery,
  postRawCountPayload,
  validateCountRequestPayload,
  validateSummaryResponse,
} from '../services/api';
import {
  computeAccepted,
  computeOverviewStats,
  formatCohortCount,
  isSuppressed,
} from '../utils/format';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('API contract validation & formatting', () => {
  it('validates the shared demo summary.json fixture', () => {
    const fixture = getDemoSummaryFixture();
    expect(fixture.files).toHaveLength(4);
    expect(fixture.cohort).toHaveLength(4);
    expect(fixture.quality).toBeUndefined();
  });

  it('preserves and validates optional extended quality metrics from live /api/summary', () => {
    const parsed = validateSummaryResponse({
      files: [{ name: 'medications', rows: 100, rejected: 0 }],
      cohort: [{ stage: 'Diabetes', count: 20 }],
      quality: {
        mapped_drugs: 95,
        unmapped_drugs: 5,
        separate_unit: 12,
        unit_alias: 2,
        mass_converted: 1,
      },
    });
    expect(parsed.quality?.mapped_drugs).toBe(95);
    expect(parsed.quality?.unmapped_drugs).toBe(5);
    expect(parsed.quality?.separate_unit).toBe(12);
    expect(parsed.quality?.unit_alias).toBe(2);
    expect(parsed.quality?.mass_converted).toBe(1);

    expect(() =>
      validateSummaryResponse({
        files: [],
        cohort: [],
        quality: { mapped_drugs: -1 },
      })
    ).toThrow();
    expect(() =>
      validateSummaryResponse({
        files: [],
        cohort: [],
        quality: { mapped_drugs: 'invalid' },
      })
    ).toThrow();
  });

  it('rejects malformed summary payloads', () => {
    expect(() => validateSummaryResponse(null)).toThrow();
    expect(() => validateSummaryResponse({ files: [] })).toThrow();
    expect(() =>
      validateSummaryResponse({
        files: [{ name: 'patients', rows: 'bad', rejected: 0 }],
        cohort: [],
      })
    ).toThrow();
  });

  it('accepts null cohort counts and never renders them as zero', () => {
    const parsed = validateSummaryResponse({
      files: [{ name: 'patients', rows: 100, rejected: 2 }],
      cohort: [
        { stage: 'Diabetes', count: 25 },
        { stage: 'Later elevated HbA1c', count: null },
      ],
    });
    expect(isSuppressed(parsed.cohort[1].count)).toBe(true);
    expect(formatCohortCount(parsed.cohort[1].count)).toBe('Suppressed (<10)');
    expect(formatCohortCount(parsed.cohort[1].count)).not.toBe('0');
  });

  it('computes overview statistics accurately', () => {
    const fixture = getDemoSummaryFixture();
    const stats = computeOverviewStats(fixture);
    expect(stats.totalRows).toBe(89500);
    expect(stats.totalRejected).toBe(551);
    expect(stats.totalAccepted).toBe(88949);
    expect(stats.patientsAccepted).toBe(499);
    expect(computeAccepted(fixture.files[0])).toBe(499);
  });

  it('validates POST /api/count payloads strictly', () => {
    expect(validateCountRequestPayload({ kind: 'diagnosis', code: '44054006' })).toBeNull();
    expect(validateCountRequestPayload({ kind: 'drug', code: 'metformin' })).toBeNull();
    expect(validateCountRequestPayload({ kind: 'lab', code: '4548-4', above: 5.7 })).toBeNull();

    expect(validateCountRequestPayload({ kind: 'diagnosis', code: '   ' })).not.toBeNull();
    expect(validateCountRequestPayload({ kind: 'drug', code: '' })).not.toBeNull();
    expect(validateCountRequestPayload({ kind: 'lab', code: '4548-4', above: Number.NaN })).not.toBeNull();
  });

  it('maps HTTP 200, 403, and 422 responses from /api/count accurately', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ count: 42 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    const ok = await postCountQuery({ kind: 'diagnosis', code: '44054006' });
    expect(ok.status).toBe('success');
    if (ok.status === 'success') {
      expect(ok.count).toBe(42);
    }

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Count suppressed' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    const suppressed = await postCountQuery({ kind: 'diagnosis', code: '999999999999' });
    expect(suppressed.status).toBe('suppressed');
    expect(suppressed.httpStatus).toBe(403);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Invalid threshold' }), {
          status: 422,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    const invalid = await postCountQuery({ kind: 'lab', code: '4548-4', above: 5.7 });
    expect(invalid.status).toBe('invalid');
    expect(invalid.httpStatus).toBe(422);
  });

  it('surfaces offline fetch errors instead of falling back to mock data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')));
    const err = await postCountQuery({ kind: 'drug', code: 'metformin' });
    expect(err.status).toBe('error');
    expect(err.httpStatus).toBeNull();
  });
});

it('fails closed on small or fractional counts even in a successful response', async () => {
  const request = {kind: 'diagnosis' as const, code: '44054006'};
  for (const count of [0, 1, 9, 10.5]) {
    expect(() => validateSummaryResponse({files: [], cohort: [{stage:'test', count}]})).toThrow();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({count}), {status:200})));
    for (const result of [await postCountQuery(request), await postRawCountPayload(request, request)]) {
      expect(result.status).toBe('error');
      expect(result).not.toHaveProperty('count');
    }
  }
});
