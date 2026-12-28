/**
 * Strict TypeScript definitions mirroring API_CONTRACT.md exactly.
 *
 * GET /api/summary -> SummaryResponse
 * POST /api/count  -> CountRequest -> CountSuccessResponse (200) | Suppressed (403) | Invalid (422)
 */

export type SourceFileName = 'patients' | 'conditions' | 'medications' | 'observations' | (string & {});

export interface FileSummary {
  name: SourceFileName;
  rows: number;
  /** Rejected input rows (includes duplicates per API_CONTRACT.md). */
  rejected: number;
  reasons?: Record<string, number>;
  rules?: Record<string, number>;
}

export interface CohortStage {
  stage: string;
  /** Unique patients in this cumulative stage. null means suppressed (<10), never 0. */
  count: number | null;
}

export interface QualityMetrics {
  mapped_drugs?: number;
  unmapped_drugs?: number;
  separate_unit?: number;
  unit_alias?: number;
  mass_converted?: number;
  [key: string]: number | undefined;
}

export interface SummaryResponse {
  files: FileSummary[];
  cohort: CohortStage[];
  /** Optional extended normalization metrics returned by live GET /api/summary. */
  quality?: QualityMetrics;
}

export type DiagnosisCountRequest = {
  kind: 'diagnosis';
  code: string;
};

export type DrugCountRequest = {
  kind: 'drug';
  code: string;
};

export type LabCountRequest = {
  kind: 'lab';
  code: string;
  above: number;
};

export type CountRequest = DiagnosisCountRequest | DrugCountRequest | LabCountRequest;

export interface CountSuccessResponse {
  count: number;
}

export interface CountErrorDetail {
  detail?: string | Array<{ msg?: string; loc?: Array<string | number>; type?: string }>;
}

export type CountQueryOutcome =
  | {
      status: 'success';
      httpStatus: 200;
      count: number;
      request: CountRequest;
      latencyMs: number;
    }
  | {
      status: 'suppressed';
      httpStatus: 403;
      detail: string;
      request: CountRequest;
      latencyMs: number;
    }
  | {
      status: 'invalid';
      httpStatus: 422;
      detail: string;
      request: CountRequest;
      latencyMs: number;
    }
  | {
      status: 'error';
      httpStatus: number | null;
      detail: string;
      request: CountRequest;
      latencyMs: number;
    };

export type DataSourceMode = 'loading' | 'live' | 'demo' | 'offline';

export type NavRoute = 'overview' | 'quality' | 'research' | 'query' | 'privacy';

export interface QueryHistoryEntry {
  id: string;
  timestamp: string;
  request: CountRequest;
  outcome: CountQueryOutcome;
}

export interface ComputedOverviewStats {
  totalRows: number;
  totalRejected: number;
  totalAccepted: number;
  acceptanceRate: number;
  rejectionRate: number;
  patientsInputRows: number | null;
  patientsAccepted: number | null;
  patientsRejected: number | null;
  finalCohortStage: CohortStage | null;
  firstCohortStage: CohortStage | null;
}
