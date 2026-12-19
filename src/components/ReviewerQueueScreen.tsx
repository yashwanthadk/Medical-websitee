import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Eye,
  MessageSquare,
} from 'lucide-react';
import type { FeedbackEntry, ReportRecord } from '../lib/types.ts';

interface ReviewerQueueScreenProps {
  reports: ReportRecord[];
  feedbackEntries: FeedbackEntry[];
  onMarkReviewed: (id: string) => void;
  onViewReport: (report: ReportRecord) => void;
}

export function ReviewerQueueScreen({
  reports,
  feedbackEntries,
  onMarkReviewed,
  onViewReport,
}: ReviewerQueueScreenProps) {
  const flaggedReports = reports.filter((r) => r.needsClinicianReview);
  const pendingCount = flaggedReports.filter((r) => !r.reviewedByClinician).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <div className="space-y-8">
        <div className="rounded-xl bg-amber-soft/75 border border-amber/25 p-5 flex items-start gap-3">
          <AlertTriangle
            className="w-5 h-5 text-amber shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-ink">
              Prototype placeholder for clinician review
            </p>
            <p className="text-sm text-ink-muted leading-relaxed">
              This screen demonstrates an internal clinician quality-check queue
              for reports flagged with low confidence, missing units or
              reference ranges, or unclear scans. In a real product, it must sit
              behind role-based authentication and audit logging.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
              Reviewer queue
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              <span className="font-mono tabular-nums">{pendingCount}</span>{' '}
              pending review
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">
                {flaggedReports.length}
              </span>{' '}
              total flagged
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">
                {feedbackEntries.length}
              </span>{' '}
              local feedback notes
            </p>
          </div>
        </div>

        {flaggedReports.length === 0 ? (
          <div className="bg-surface rounded-xl border border-hairline shadow-sm p-10 text-center space-y-3">
            <ClipboardList
              className="w-9 h-9 text-ink-muted mx-auto"
              aria-hidden="true"
            />
            <h2 className="font-display text-xl font-medium text-ink">
              No flagged reports in queue
            </h2>
            <p className="text-sm text-ink-muted max-w-md mx-auto">
              Blood reports with missing fields, low-confidence rows, or
              unreadable sections — and imaging uploads that fail basic quality
              checks — appear here automatically.
            </p>
          </div>
        ) : (
          <div className="bg-surface rounded-xl border border-hairline shadow-sm divide-y divide-hairline">
            {flaggedReports.map((report) => {
              const title =
                report.modality === 'blood'
                  ? report.documentMeta.document_type || 'Blood report'
                  : report.documentMeta?.doc_type ||
                    `${report.modality === 'xray' ? 'X-ray' : 'ECG'} report`;
              const reasonSummary =
                report.modality === 'blood'
                  ? `${report.reviewFlags.length} review ${report.reviewFlags.length === 1 ? 'flag' : 'flags'} (${report.reviewFlags
                      .slice(0, 2)
                      .map((f) => f.label)
                      .join(', ')})`
                  : report.reviewFlags && report.reviewFlags.length > 0
                    ? `${report.reviewFlags.length} review ${report.reviewFlags.length === 1 ? 'flag' : 'flags'} (${report.reviewFlags
                        .slice(0, 2)
                        .map((f) => f.label)
                        .join(', ')})`
                    : `${report.qualityChecks.filter((c) => !c.passed).length} failed quality check(s)`;

              return (
                <article
                  key={report.id}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold text-ink">
                        {title}
                      </h2>
                      {report.reviewedByClinician ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sage-soft text-sage text-xs font-medium whitespace-nowrap">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          <span>Reviewed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-soft text-amber text-xs font-medium whitespace-nowrap">
                          <AlertTriangle
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          <span>Needs review</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">
                      Saved {new Date(report.createdAt).toLocaleString()}
                      <span aria-hidden="true"> · </span>
                      <span>{reasonSummary}</span>
                    </p>
                    {report.reviewedByClinician && report.reviewedAt && (
                      <p className="text-xs text-sage">
                        Marked reviewed on{' '}
                        {new Date(report.reviewedAt).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onViewReport(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-hairline bg-surface text-sm font-medium text-ink hover:bg-surface-muted transition-colors min-h-[40px] cursor-pointer"
                    >
                      <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Inspect</span>
                    </button>

                    <button
                      type="button"
                      disabled={report.reviewedByClinician}
                      onClick={() => onMarkReviewed(report.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors disabled:opacity-45 disabled:cursor-not-allowed min-h-[40px] cursor-pointer"
                    >
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {report.reviewedByClinician
                          ? 'Reviewed'
                          : 'Mark reviewed'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Local Feedback Log */}
        {feedbackEntries.length > 0 && (
          <section className="space-y-4 pt-4 border-t border-hairline">
            <h2 className="font-display text-xl font-medium text-ink flex items-center gap-2">
              <MessageSquare
                className="w-5 h-5 text-teal"
                aria-hidden="true"
              />
              <span>Submitted feedback (local)</span>
            </h2>
            <div className="bg-surface rounded-xl border border-hairline shadow-sm divide-y divide-hairline">
              {feedbackEntries.map((entry) => (
                <div key={entry.id} className="p-4 sm:p-5 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-semibold text-ink">
                      {entry.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(entry.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-ink-muted leading-relaxed">
                    {entry.message}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
