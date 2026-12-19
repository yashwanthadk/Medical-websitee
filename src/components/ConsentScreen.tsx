import { useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { CONSENT_VERSION, FIXED_SAFETY_COPY } from '../lib/safety.ts';
import type { ConsentRecord } from '../lib/types.ts';
import { ProgressStepper } from './ProgressStepper.tsx';

interface ConsentScreenProps {
  existingConsent: ConsentRecord | null;
  onAccept: (record: ConsentRecord) => void;
  onRevoke: () => void;
  onBack: () => void;
}

export function ConsentScreen({
  existingConsent,
  onAccept,
  onRevoke,
  onBack,
}: ConsentScreenProps) {
  const [authorizedPatient, setAuthorizedPatient] = useState(
    existingConsent?.authorizedPatient ?? false
  );
  const [informationalOnly, setInformationalOnly] = useState(
    existingConsent?.informationalOnly ?? false
  );

  const canContinue = authorizedPatient && informationalOnly;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canContinue) return;
    onAccept({
      version: CONSENT_VERSION,
      acceptedAt: new Date().toISOString(),
      authorizedPatient: true,
      informationalOnly: true,
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <ProgressStepper current="consent" />

      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Before you upload a report
          </h1>
          <p className="text-base text-ink-muted leading-relaxed">
            Please review how this prototype handles your document and confirm
            both statements below to continue.
          </p>
        </div>

        {existingConsent && (
          <div className="rounded-xl bg-sage-soft border border-sage/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-sage">
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Consent version{' '}
                <span className="font-mono tabular-nums">
                  {existingConsent.version}
                </span>{' '}
                accepted on{' '}
                {new Date(existingConsent.acceptedAt).toLocaleString()}.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAuthorizedPatient(false);
                setInformationalOnly(false);
                onRevoke();
              }}
              className="text-xs font-medium text-sage underline underline-offset-4 hover:opacity-80 self-start sm:self-center whitespace-nowrap cursor-pointer"
            >
              Reset consent
            </button>
          </div>
        )}

        <div className="bg-surface rounded-xl border border-hairline shadow-sm divide-y divide-hairline">
          <div className="p-6 space-y-2">
            <h2 className="text-base font-semibold text-ink">
              Purpose of this tool
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Medical Report Analyzer helps adults read and understand standard
              terminology printed inside their own blood test reports by pairing
              extracted values with plain-language educational explanations.
            </p>
          </div>

          <div className="p-6 space-y-2">
            <h2 className="text-base font-semibold text-ink">
              What is extracted
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              For blood reports, the tool pulls only what is visibly printed:
              report date, lab name, patient name (masked by default), test
              names, values, units, printed reference ranges, page numbers, and
              any unreadable sections. For X-ray and ECG files, it records only
              your file metadata and manual details—no AI interpretation is run.
            </p>
          </div>

          <div className="p-6 space-y-2">
            <h2 className="text-base font-semibold text-ink">
              What this tool does not do
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              It does <strong>not</strong> diagnose conditions, rule out serious
              illness, triage urgent symptoms, or recommend starting, stopping,
              or changing any medication or dose. Always speak with a qualified
              healthcare professional about your results.
            </p>
          </div>

          <div className="p-6 space-y-2">
            <h2 className="text-base font-semibold text-ink">
              Storage, retention, and deletion
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              In this prototype, saved reports, consent records, and feedback
              are stored only in your browser’s local storage on this device. No
              user accounts or remote databases are created. You can remove any
              saved report at any time using the{' '}
              <span className="font-medium text-ink">Delete report</span>{' '}
              button, which clears it from both the screen and local storage.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 pt-2">
          <div className="space-y-3">
            <label
              htmlFor="consent-authorized"
              className={`flex items-start gap-3.5 p-4 rounded-xl border transition-colors cursor-pointer ${
                authorizedPatient
                  ? 'bg-teal-soft/60 border-teal'
                  : 'bg-surface border-hairline hover:bg-surface-muted/60'
              }`}
            >
              <input
                id="consent-authorized"
                type="checkbox"
                checked={authorizedPatient}
                onChange={(e) => setAuthorizedPatient(e.target.checked)}
                className="mt-0.5 w-5 h-5 accent-teal shrink-0 cursor-pointer"
              />
              <span className="text-sm sm:text-base text-ink leading-snug">
                I am the patient or am authorized to upload this document.
              </span>
            </label>

            <label
              htmlFor="consent-informational"
              className={`flex items-start gap-3.5 p-4 rounded-xl border transition-colors cursor-pointer ${
                informationalOnly
                  ? 'bg-teal-soft/60 border-teal'
                  : 'bg-surface border-hairline hover:bg-surface-muted/60'
              }`}
            >
              <input
                id="consent-informational"
                type="checkbox"
                checked={informationalOnly}
                onChange={(e) => setInformationalOnly(e.target.checked)}
                className="mt-0.5 w-5 h-5 accent-teal shrink-0 cursor-pointer"
              />
              <span className="text-sm sm:text-base text-ink leading-snug">
                I understand this is informational and not medical advice.
              </span>
            </label>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
            >
              Back to home
            </button>

            <button
              type="submit"
              disabled={!canContinue}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-teal text-white text-sm sm:text-base font-medium hover:bg-teal-hover transition-colors disabled:opacity-45 disabled:cursor-not-allowed min-h-[48px] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Agree and continue to upload</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-ink-muted leading-relaxed">
            Consent version{' '}
            <span className="font-mono tabular-nums">{CONSENT_VERSION}</span> ·{' '}
            {FIXED_SAFETY_COPY.footerAndLanding}
          </p>
        </form>
      </div>
    </div>
  );
}
