import type { ComputedOverviewStats, FileSummary, SummaryResponse } from '../types/api';

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatInt(value: number): string {
  return numberFormatter.format(Math.round(value));
}

export function formatCompact(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return formatInt(value);
}

export function formatPercent(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(decimals)}%`;
}

/**
 * Contract rule: null means suppressed (<10). NEVER render null as 0.
 */
export function formatCohortCount(count: number | null): string {
  if (count === null) {
    return 'Suppressed (<10)';
  }
  return formatInt(count);
}

export function isSuppressed(count: number | null): count is null {
  return count === null;
}

export function computeAccepted(file: FileSummary): number {
  return Math.max(0, file.rows - file.rejected);
}

export function computeFileAcceptanceRate(file: FileSummary): number {
  if (file.rows <= 0) return 0;
  return (computeAccepted(file) / file.rows) * 100;
}

export function computeFileRejectionRate(file: FileSummary): number {
  if (file.rows <= 0) return 0;
  return (file.rejected / file.rows) * 100;
}

export function computeOverviewStats(summary: SummaryResponse): ComputedOverviewStats {
  const totalRows = summary.files.reduce((acc, f) => acc + f.rows, 0);
  const totalRejected = summary.files.reduce((acc, f) => acc + f.rejected, 0);
  const totalAccepted = Math.max(0, totalRows - totalRejected);
  const acceptanceRate = totalRows > 0 ? (totalAccepted / totalRows) * 100 : 0;
  const rejectionRate = totalRows > 0 ? (totalRejected / totalRows) * 100 : 0;

  const patientsFile = summary.files.find((f) => f.name.toLowerCase() === 'patients') ?? null;

  return {
    totalRows,
    totalRejected,
    totalAccepted,
    acceptanceRate,
    rejectionRate,
    patientsInputRows: patientsFile ? patientsFile.rows : null,
    patientsAccepted: patientsFile ? computeAccepted(patientsFile) : null,
    patientsRejected: patientsFile ? patientsFile.rejected : null,
    firstCohortStage: summary.cohort.length > 0 ? summary.cohort[0] : null,
    finalCohortStage: summary.cohort.length > 0 ? summary.cohort[summary.cohort.length - 1] : null,
  };
}

export function formatFileLabel(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Unknown';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function formatErrorDetail(detail: unknown, fallback: string): string {
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (item && typeof item === 'object' && 'msg' in item && typeof item.msg === 'string') {
          return item.msg;
        }
        return null;
      })
      .filter((msg): msg is string => Boolean(msg));
    if (messages.length > 0) {
      return messages.join('; ');
    }
  }
  return fallback;
}
