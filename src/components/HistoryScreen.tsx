import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Download,
  Eye,
  FileStack,
  FlaskConical,
  ScanLine,
  Trash2,
} from 'lucide-react';
import {
  buildBloodReportTextExport,
  buildImagingReportTextExport,
} from '../lib/safety.ts';
import type { ReportRecord, UserSession } from '../lib/types.ts';
import { triggerTextDownload } from './ResultScreen.tsx';

interface HistoryScreenProps {
  session: UserSession;
  reports: ReportRecord[];
  onViewReport: (report: ReportRecord) => void;
  onDeleteReport: (id: string) => void;
  onStartReport: () => void;
  onDeleteAccount: () => void | Promise<void>;
}

export function HistoryScreen({
  session,
  reports,
  onViewReport,
  onDeleteReport,
  onStartReport,
  onDeleteAccount,
}: HistoryScreenProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  const handleExport = (report: ReportRecord) => {
    if (report.modality === 'blood') {
      triggerTextDownload(
        `blood-report-${report.documentMeta.report_date || report.id}.txt`,
        buildBloodReportTextExport(report)
      );
    } else {
      triggerTextDownload(
        `${report.modality}-record-${report.metadata.date || report.id}.txt`,
        buildImagingReportTextExport(report)
      );
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
              Saved reports
            </h1>
            <p className="text-sm sm:text-base text-ink-muted mt-1.5">
              Stored only on this device in browser local storage. Delete any
              entry at any time to remove it permanently.
            </p>
          </div>
          {reports.length > 0 && (
            <button
              type="button"
              onClick={onStartReport}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors whitespace-nowrap min-h-[44px] self-start sm:self-auto cursor-pointer"
            >
              <span>Analyze another report</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>

        {reports.length === 0 ? (
          <div className="bg-surface rounded-xl border border-hairline shadow-sm p-10 sm:p-14 text-center space-y-5">
            <FileStack
              className="w-10 h-10 text-ink-muted mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="font-display text-2xl font-medium text-ink">
                No reports saved yet
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Start with a blood report to pull out test results and read
                plain-language explanations, or record an X-ray or ECG file.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartReport}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors min-h-[48px] cursor-pointer"
            >
              <span>Start with a blood report</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="bg-surface rounded-xl border border-hairline shadow-sm divide-y divide-hairline">
            {reports.map((report) => {
              const isBlood = report.modality === 'blood';
              const dateDisplay = isBlood
                ? report.documentMeta.report_date ||
                  new Date(report.createdAt).toLocaleDateString()
                : report.documentMeta?.report_date ||
                  report.metadata.date ||
                  new Date(report.createdAt).toLocaleDateString();
              const title = isBlood
                ? report.documentMeta.document_type || 'Blood report'
                : report.documentMeta?.doc_type ||
                  (report.modality === 'xray'
                    ? `X-ray · ${report.metadata.bodyPart || 'Printed report'}`
                    : `ECG · ${report.metadata.recordingType || 'Printed report'}`);
              const statusText = isBlood
                ? `${report.items.length} results explained`
                : report.status === 'text_explained'
                  ? 'Printed text explained (images not interpreted)'
                  : 'AI interpretation of images: not yet enabled.';

              return (
                <article
                  key={report.id}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="w-10 h-10 rounded-lg bg-surface-muted text-teal flex items-center justify-center shrink-0 mt-0.5">
                      {report.modality === 'blood' ? (
                        <FlaskConical className="w-5 h-5" aria-hidden="true" />
                      ) : report.modality === 'xray' ? (
                        <ScanLine className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <Activity className="w-5 h-5" aria-hidden="true" />
                      )}
                    </span>

                    <div className="min-w-0 space-y-1">
                      <h2 className="text-base font-semibold text-ink truncate">
                        {title}
                      </h2>
                      <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono tabular-nums">
                          {dateDisplay}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">
                          {report.modality === 'xray'
                            ? 'X-ray'
                            : report.modality === 'ecg'
                              ? 'ECG'
                              : 'Blood report'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{statusText}</span>
                        {report.reviewedByClinician && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sage font-medium">
                              Reviewed
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onViewReport(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-hairline bg-surface text-sm font-medium text-ink hover:bg-surface-muted transition-colors min-h-[40px] cursor-pointer"
                    >
                      <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>View</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExport(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-hairline bg-surface text-sm font-medium text-ink hover:bg-surface-muted transition-colors min-h-[40px] cursor-pointer"
                    >
                      <Download
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Export</span>
                    </button>

                    {confirmingId === report.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmingId(null);
                            onDeleteReport(report.id);
                          }}
                          className="px-3 py-2 rounded-lg bg-crimson text-white text-xs font-medium min-h-[40px] cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          className="px-2.5 py-2 rounded-lg border border-hairline text-xs text-ink-muted hover:text-ink min-h-[40px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingId(report.id)}
                        aria-label={`Delete ${title}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline bg-surface text-sm font-medium text-crimson hover:bg-crimson-soft transition-colors min-h-[40px] cursor-pointer"
                      >
                        <Trash2
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Account storage & deletion control */}
        <section className="pt-6 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-ink">
              Signed in as{' '}
              <span className="font-mono text-xs text-teal">
                {session.isGuest ? 'Guest' : session.email}
              </span>
            </p>
            <p className="text-xs text-ink-muted">
              Reports, consent records, and feedback for this account are stored
              separately on this device. Deleting this account clears all of its
              local data.
            </p>
          </div>

          <div className="shrink-0">
            {!confirmDeleteAccount ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(true)}
                className="px-4 py-2 rounded-lg border border-crimson/30 bg-surface text-crimson text-xs font-medium hover:bg-crimson-soft transition-colors min-h-[40px] cursor-pointer"
              >
                {session.isGuest ? 'Clear guest data' : 'Delete account'}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-muted">Remove all data?</span>
                <button
                  type="button"
                  onClick={onDeleteAccount}
                  className="px-3 py-2 rounded-lg bg-crimson text-white text-xs font-medium min-h-[40px] cursor-pointer"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(false)}
                  className="px-3 py-2 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium min-h-[40px] cursor-pointer"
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
