import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  MessageSquare,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  buildBloodReportTextExport,
  evaluateAgainstReportRange,
  FIXED_SAFETY_COPY,
  maskPatientName,
} from '../lib/safety.ts';
import type { BloodReportRecord } from '../lib/types.ts';
import { ProgressStepper } from './ProgressStepper.tsx';
import {
  ConfidenceBadge,
  NotFoundTag,
  RangeStatusBadge,
} from './StatusBadge.tsx';

interface ResultScreenProps {
  report: BloodReportRecord;
  onDelete: (id: string) => void;
  onOpenFeedback: (reportId: string) => void;
  onBackToHistory: () => void;
}

export function triggerTextDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ResultScreen({
  report,
  onDelete,
  onOpenFeedback,
  onBackToHistory,
}: ResultScreenProps) {
  const [revealName, setRevealName] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const statuses = report.items.map((item) =>
    evaluateAgainstReportRange(item.value, item.reference_range)
  );
  const totalCount = report.items.length;
  const outsideCount = statuses.filter((s) => s === 'outside').length;
  const unknownCount = statuses.filter((s) => s === 'unknown').length;

  const hasPatientName = Boolean(report.documentMeta.patient_name?.trim());
  const displayName = revealName
    ? report.documentMeta.patient_name || 'Not listed'
    : maskPatientName(report.documentMeta.patient_name);

  const handleDownloadText = () => {
    const text = buildBloodReportTextExport(report);
    const dateSlug = report.documentMeta.report_date || 'report';
    triggerTextDownload(`blood-report-summary-${dateSlug}.txt`, text);
  };

  return (
    <div className="print-container max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <ProgressStepper current="result" />

      <div className="space-y-8">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
              Your blood report guide
            </h1>
            <p className="text-sm text-ink-muted mt-1.5">
              {FIXED_SAFETY_COPY.results}
            </p>
          </div>
          <div className="no-print text-xs text-ink-muted">
            {report.mode === 'mock' ? 'Mock mode sample data' : 'Live extraction'}
            {report.reviewedByClinician && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-sage font-medium">
                  Marked reviewed (prototype)
                </span>
              </>
            )}
          </div>
        </div>

        {/* 1. Document details */}
        <section
          aria-labelledby="doc-details-heading"
          className="print-card bg-surface rounded-xl border border-hairline shadow-sm p-6"
        >
          <h2
            id="doc-details-heading"
            className="text-sm font-semibold text-ink mb-4"
          >
            Document details
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
            <div>
              <dt className="text-xs text-ink-muted mb-1">Report date</dt>
              <dd className="font-medium text-ink font-mono tabular-nums">
                {report.documentMeta.report_date || 'Not found'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-1">Lab name</dt>
              <dd className="font-medium text-ink">
                {report.documentMeta.lab_name || 'Not found'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-1">Patient name</dt>
              <dd className="flex items-center gap-2.5 flex-wrap">
                <span className="font-medium text-ink font-mono">
                  {displayName}
                </span>
                {hasPatientName && (
                  <button
                    type="button"
                    onClick={() => setRevealName((v) => !v)}
                    className="no-print inline-flex items-center gap-1 text-xs font-medium text-teal hover:text-teal-hover underline underline-offset-4 cursor-pointer"
                    aria-label={
                      revealName ? 'Hide patient name' : 'Reveal patient name'
                    }
                  >
                    {revealName ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reveal</span>
                      </>
                    )}
                  </button>
                )}
              </dd>
            </div>
          </dl>
        </section>

        {/* 2. Summary banner */}
        <section
          aria-label="Report summary"
          className="print-card rounded-xl bg-teal-soft/75 border border-teal/20 p-5 sm:p-6"
        >
          <p className="text-base sm:text-lg text-ink leading-relaxed font-medium">
            We found{' '}
            <span className="font-mono tabular-nums font-semibold">
              {totalCount}
            </span>{' '}
            {totalCount === 1 ? 'result' : 'results'}.{' '}
            <span className="font-mono tabular-nums font-semibold">
              {outsideCount}
            </span>{' '}
            {outsideCount === 1 ? 'is' : 'are'} outside the lab’s stated
            reference range.
            {unknownCount > 0 && (
              <>
                {' '}
                <span className="font-mono tabular-nums font-semibold">
                  {unknownCount}
                </span>{' '}
                {unknownCount === 1 ? 'has' : 'have'} no printed reference range
                so status cannot be determined.
              </>
            )}{' '}
            This is not a diagnosis.
          </p>
        </section>

        {/* 3. Results table with source trace and accessible status badge */}
        <section aria-labelledby="results-table-heading" className="space-y-4">
          <h2
            id="results-table-heading"
            className="font-display text-2xl font-medium text-ink"
          >
            Extracted results
          </h2>

          {/* Desktop Table */}
          <div className="print-card hidden md:block bg-surface rounded-xl border border-hairline shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline bg-surface-muted/60 text-xs font-semibold text-ink-muted">
                  <th className="py-3.5 px-5">Test</th>
                  <th className="py-3.5 px-4">Value</th>
                  <th className="py-3.5 px-4">Unit</th>
                  <th className="py-3.5 px-4">Report reference range</th>
                  <th className="py-3.5 px-4">Source</th>
                  <th className="py-3.5 px-5">Status vs. report range</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-sm">
                {report.items.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-canvas/60 transition-colors"
                  >
                    <td className="py-3.5 px-5 font-medium text-ink">
                      {item.test_name || <NotFoundTag />}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-ink">
                      {item.value || <NotFoundTag />}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-ink-muted">
                      {item.unit || <NotFoundTag />}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-ink-muted">
                      {item.reference_range || <NotFoundTag />}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-ink-muted">
                      Page {item.page}
                    </td>
                    <td className="py-3.5 px-5">
                      <RangeStatusBadge status={statuses[idx]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden space-y-3">
            {report.items.map((item, idx) => (
              <div
                key={item.id}
                className="print-card bg-surface rounded-xl border border-hairline shadow-sm p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold text-ink text-base">
                    {item.test_name || <NotFoundTag />}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-ink-muted shrink-0">
                    Page {item.page}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-ink-muted">Value</p>
                    <p className="font-mono tabular-nums text-ink mt-0.5">
                      {item.value || <NotFoundTag />}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-muted">Unit</p>
                    <p className="font-mono text-ink-muted mt-0.5">
                      {item.unit || <NotFoundTag />}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-ink-muted">
                      Report reference range
                    </p>
                    <p className="font-mono tabular-nums text-ink-muted mt-0.5">
                      {item.reference_range || <NotFoundTag />}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-hairline flex items-center justify-between gap-2">
                  <RangeStatusBadge status={statuses[idx]} />
                  <ConfidenceBadge level={item.confidence} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Plain-language explanation per test */}
        <section
          aria-labelledby="explanations-heading"
          className="space-y-4"
        >
          <div>
            <h2
              id="explanations-heading"
              className="font-display text-2xl font-medium text-ink"
            >
              Plain-language explanations
            </h2>
            <p className="text-sm text-ink-muted mt-1">
              Each note compares only to the reference range printed on your own
              report — never to outside universal ranges.
            </p>
          </div>

          <div className="divide-y divide-hairline bg-surface rounded-xl border border-hairline shadow-sm">
            {report.items.map((item, idx) => {
              const exp = report.explanation.explanations[idx];
              const status = statuses[idx];
              return (
                <article
                  key={item.id}
                  className="print-card p-5 sm:p-6 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="text-base sm:text-lg font-semibold text-ink">
                        {item.test_name || 'Unnamed test'}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-ink-muted">
                        {item.value || 'Not found'} {item.unit || ''} · Page{' '}
                        {item.page}
                      </span>
                    </div>
                    <RangeStatusBadge status={status} />
                  </div>

                  {exp ? (
                    <div className="space-y-2.5 text-sm leading-relaxed text-ink-muted max-w-3xl">
                      <p>
                        <strong className="font-medium text-ink">
                          What it generally measures:{' '}
                        </strong>
                        {exp.plain_meaning}
                      </p>
                      <p>
                        <strong className="font-medium text-ink">
                          Compared to your report’s range:{' '}
                        </strong>
                        {status === 'unknown'
                          ? 'Cannot determine from this report.'
                          : exp.status_vs_report_range}
                      </p>
                      <p>
                        <strong className="font-medium text-ink">
                          General context:{' '}
                        </strong>
                        {exp.context_note}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-ink-muted">
                      No explanation text was returned for this line. Please ask
                      your clinician about this result.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* 5. Review flags */}
        <section
          aria-labelledby="review-flags-heading"
          className="print-card bg-surface rounded-xl border border-hairline shadow-sm p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="review-flags-heading"
              className="font-display text-xl font-medium text-ink"
            >
              Review flags
            </h2>
            <span className="text-xs text-ink-muted font-mono tabular-nums">
              {report.reviewFlags.length}{' '}
              {report.reviewFlags.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {report.reviewFlags.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No missing fields, unreadable sections, conflicting duplicate
              values, or low-confidence entries were flagged for this report.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {report.reviewFlags.map((flag, idx) => (
                <li
                  key={`${flag.kind}_${idx}`}
                  className="flex items-start gap-2.5 rounded-lg bg-amber-soft/65 border border-amber/20 px-4 py-3 text-sm"
                >
                  <AlertTriangle
                    className="w-4 h-4 text-amber shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold text-ink">
                      {flag.label}:{' '}
                    </span>
                    <span className="text-ink-muted">{flag.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 6. Questions to ask your doctor */}
        <section
          aria-labelledby="doctor-questions-heading"
          className="print-card bg-surface rounded-xl border border-hairline shadow-sm p-6 space-y-4"
        >
          <h2
            id="doctor-questions-heading"
            className="font-display text-2xl font-medium text-ink"
          >
            Questions to ask your doctor
          </h2>
          <p className="text-sm text-ink-muted">
            Based solely on the verified results in this report. Bring these
            along to your next appointment.
          </p>
          <ol className="space-y-3 list-decimal pl-5 text-sm sm:text-base text-ink leading-relaxed max-w-3xl">
            {report.explanation.questions_for_doctor.map((q, idx) => (
              <li key={idx} className="pl-1">
                {q}
              </li>
            ))}
          </ol>
        </section>

        {/* 7. Emergency Warning Section */}
        <section
          role="alert"
          aria-labelledby="emergency-heading"
          className="print-card rounded-xl bg-crimson-soft border border-crimson/30 p-5 sm:p-6 flex items-start gap-3.5"
        >
          <AlertOctagon
            className="w-6 h-6 text-crimson shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2
              id="emergency-heading"
              className="text-sm sm:text-base font-semibold text-crimson"
            >
              When to seek emergency care
            </h2>
            <p className="text-sm sm:text-base text-ink leading-relaxed">
              {FIXED_SAFETY_COPY.emergency}
            </p>
          </div>
        </section>

        {/* 8. Actions */}
        <section
          aria-label="Report actions"
          className="no-print flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-hairline"
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadText}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors min-h-[44px] cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download summary (.txt)</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenFeedback(report.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Give feedback</span>
            </button>

            <button
              type="button"
              onClick={onBackToHistory}
              className="px-3 py-2.5 text-sm font-medium text-ink-muted hover:text-ink underline underline-offset-4 min-h-[44px] cursor-pointer"
            >
              All saved reports
            </button>
          </div>

          <div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-crimson/30 bg-surface text-crimson text-sm font-medium hover:bg-crimson-soft transition-colors min-h-[44px] cursor-pointer"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Delete this report</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-muted">Remove permanently?</span>
                <button
                  type="button"
                  onClick={() => onDelete(report.id)}
                  className="px-3.5 py-2 rounded-lg bg-crimson text-white text-xs font-medium hover:opacity-90 min-h-[40px] cursor-pointer"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-2 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:bg-surface-muted min-h-[40px] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
