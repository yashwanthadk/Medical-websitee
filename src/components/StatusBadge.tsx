import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Lock,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { FIXED_SAFETY_COPY } from '../lib/safety.ts';
import type { ConfidenceLevel, RangeStatus } from '../lib/types.ts';

export function RangeStatusBadge({
  status,
  variant = 'report',
}: {
  status: RangeStatus;
  variant?: 'report' | 'printed';
}) {
  if (status === 'within') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sage-soft text-sage text-xs font-medium whitespace-nowrap"
        role="status"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{variant === 'printed' ? 'Within printed range' : 'Within range'}</span>
      </span>
    );
  }
  if (status === 'outside') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-soft text-amber text-xs font-medium whitespace-nowrap"
        role="status"
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{variant === 'printed' ? 'Outside printed range' : 'Outside range'}</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-muted text-ink-muted text-xs font-medium whitespace-nowrap"
      role="status"
    >
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Cannot determine</span>
    </span>
  );
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  if (level === 'high') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sage-soft text-sage text-xs font-medium whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>High</span>
      </span>
    );
  }
  if (level === 'medium') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-soft text-amber text-xs font-medium whitespace-nowrap">
        <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Medium</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-crimson-soft text-crimson text-xs font-medium whitespace-nowrap">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Low</span>
    </span>
  );
}

export function NotFoundTag() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-soft text-amber text-xs font-medium whitespace-nowrap">
      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>Not found</span>
    </span>
  );
}

export function NotEnabledBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md bg-surface-muted border border-hairline text-ink font-medium ${
        compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'
      }`}
      role="status"
    >
      <Lock className="w-3.5 h-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
      <span>{FIXED_SAFETY_COPY.imageBadge}</span>
    </span>
  );
}
