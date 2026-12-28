import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type KpiTone = 'navy' | 'teal' | 'emerald' | 'rose' | 'amber' | 'slate';

interface KpiCardProps {
  label: string;
  value: string;
  subtitle?: string;
  badge?: string;
  icon: LucideIcon;
  tone?: KpiTone;
  highlight?: boolean;
}

const toneClasses: Record<KpiTone, { iconBg: string; iconText: string; badge: string }> = {
  navy: {
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-800',
    badge: 'bg-slate-100 text-slate-700',
  },
  teal: {
    iconBg: 'bg-teal-50',
    iconText: 'text-teal-700',
    badge: 'bg-teal-50 text-teal-800 border border-teal-200/70',
  },
  emerald: {
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-800 border border-emerald-200/70',
  },
  rose: {
    iconBg: 'bg-rose-50',
    iconText: 'text-rose-700',
    badge: 'bg-rose-50 text-rose-800 border border-rose-200/70',
  },
  amber: {
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-700',
    badge: 'bg-amber-50 text-amber-900 border border-amber-200/70',
  },
  slate: {
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-600',
    badge: 'bg-slate-100 text-slate-700',
  },
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subtitle,
  badge,
  icon: Icon,
  tone = 'navy',
  highlight = false,
}) => {
  const styles = toneClasses[tone];
  return (
    <article
      className={`group rounded-xl border p-5 transition-all duration-150 ${
        highlight
          ? 'border-teal-300/80 bg-white shadow-sm ring-1 ring-teal-100'
          : 'border-slate-200/90 bg-white shadow-xs hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">{label}</p>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.iconBg} ${styles.iconText}`}
          aria-hidden="true"
        >
          <Icon className="h-4.5 w-4.5" />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
        <p className="font-display text-2xl font-bold tracking-tight text-navy-900 tabular-nums sm:text-[28px]">
          {value}
        </p>
        {badge && (
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}>
            {badge}
          </span>
        )}
      </div>
      {subtitle && <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{subtitle}</p>}
    </article>
  );
};
