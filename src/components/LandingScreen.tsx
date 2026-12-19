import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  FileCheck2,
  FlaskConical,
  ScanLine,
  ShieldAlert,
} from 'lucide-react';
import { FIXED_SAFETY_COPY } from '../lib/safety.ts';
import type { Modality } from '../lib/types.ts';
import { NotEnabledBadge } from './StatusBadge.tsx';

interface LandingScreenProps {
  reportCount: number;
  onSelectModality: (modality: Modality) => void;
  onViewHistory: () => void;
}

const HERO_IMAGE_SRC = '/src/assets/images/clinical_desk_hero_1797656901415.jpg';

export function LandingScreen({
  reportCount,
  onSelectModality,
  onViewHistory,
}: LandingScreenProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="animate-enter">
      {/* Hero Split */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] tracking-tight text-ink font-medium">
              Understand your medical report in plain language.
            </h1>

            <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-xl">
              Upload a blood report to pull out each printed test value, double
              check the numbers yourself, and read clear, everyday explanations
              of what the terms generally mean. This tool is for education only
              — it does not diagnose conditions, suggest treatments, or replace
              your doctor.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onSelectModality('blood')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-teal text-white text-sm sm:text-base font-medium hover:bg-teal-hover transition-colors min-h-[48px] cursor-pointer"
              >
                <span>Start with a blood report</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {reportCount > 0 && (
                <button
                  type="button"
                  onClick={onViewHistory}
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium text-teal hover:text-teal-hover underline underline-offset-4 transition-colors min-h-[48px] cursor-pointer"
                >
                  View saved reports ({reportCount})
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-hairline flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
              <span>PDF, JPG, or PNG up to 10 MB</span>
              <span aria-hidden="true">·</span>
              <span>Human verification before explanation</span>
              <span aria-hidden="true">·</span>
              <span>Stored locally on this device</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[260px] sm:min-h-[340px] rounded-xl overflow-hidden bg-surface-muted border border-hairline shadow-sm">
              {!imageError ? (
                <img
                  src={HERO_IMAGE_SRC}
                  alt="Calm limestone desk with a neatly folded blank paper document, ceramic cup, and glass vessel in morning light"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-teal-soft via-canvas to-sage-soft">
                  <FileCheck2
                    className="w-10 h-10 text-teal mb-3"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg text-ink">
                    Plain-language lab report guide
                  </p>
                  <p className="text-sm text-ink-muted mt-1 max-w-xs">
                    Review every extracted number beside its original page
                    before reading explanations.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modality Selection Cards */}
      <section
        aria-labelledby="modalities-heading"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 border-t border-hairline pt-12">
          <div>
            <h2
              id="modalities-heading"
              className="font-display text-2xl sm:text-3xl font-medium text-ink"
            >
              Choose a report type
            </h2>
            <p className="text-sm sm:text-base text-ink-muted mt-1.5 max-w-2xl">
              Blood reports include full extraction, editable review, and
              plain-language explanations. X-ray and ECG read and explain
              printed report text only — never the image or waveform itself.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Blood Report */}
          <article className="bg-surface rounded-xl border border-hairline shadow-sm p-6 sm:p-7 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="w-10 h-10 rounded-lg bg-teal-soft text-teal flex items-center justify-center shrink-0">
                  <FlaskConical className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-medium text-sage">Available</span>
              </div>
              <div>
                <h3 className="font-display text-xl font-medium text-ink">
                  Blood report
                </h3>
                <p className="text-sm text-ink-muted leading-relaxed mt-2">
                  Extract printed test names, values, units, and reference
                  ranges. Review every row, then read simple explanations and
                  suggested questions for your doctor.
                </p>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-hairline">
              <button
                type="button"
                onClick={() => onSelectModality('blood')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-teal hover:text-teal-hover transition-colors min-h-[40px] cursor-pointer"
              >
                <span>Analyze blood report</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* X-ray */}
          <article className="bg-surface rounded-xl border border-hairline shadow-sm p-6 sm:p-7 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="w-10 h-10 rounded-lg bg-surface-muted text-ink-muted flex items-center justify-center shrink-0">
                  <ScanLine className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="font-display text-xl font-medium text-ink">
                  X-ray
                </h3>
                <p className="text-sm text-ink-muted leading-relaxed mt-2">
                  Read printed measurements, Findings, Impression, and sign-off
                  text from your X-ray report in plain words. The X-ray picture
                  itself is never interpreted.
                </p>
              </div>
              <div>
                <NotEnabledBadge compact />
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-hairline">
              <button
                type="button"
                onClick={() => onSelectModality('xray')}
                className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-teal transition-colors min-h-[40px] cursor-pointer"
              >
                <span>Read X-ray report text</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* ECG */}
          <article className="bg-surface rounded-xl border border-hairline shadow-sm p-6 sm:p-7 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="w-10 h-10 rounded-lg bg-surface-muted text-ink-muted flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="font-display text-xl font-medium text-ink">
                  ECG
                </h3>
                <p className="text-sm text-ink-muted leading-relaxed mt-2">
                  Read printed measurements (like HR, PR, QRS, QT, QTc) and
                  written report text from your ECG printout in plain words. The
                  waveform itself is never read for findings.
                </p>
              </div>
              <div>
                <NotEnabledBadge compact />
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-hairline">
              <button
                type="button"
                onClick={() => onSelectModality('ecg')}
                className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-teal transition-colors min-h-[40px] cursor-pointer"
              >
                <span>Read ECG printed text</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* How it works — editorial numbering */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="border-t border-hairline pt-12">
          <h2 className="font-display text-2xl font-medium text-ink mb-8">
            How the blood report flow works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              {
                num: '01.',
                title: 'Confirm consent',
                body: 'Review how information is processed, what this tool does not do, and how records are stored locally.',
              },
              {
                num: '02.',
                title: 'Upload document',
                body: 'Add a PDF, JPG, or PNG up to 10 MB, or load the built-in sample blood report to explore the flow.',
              },
              {
                num: '03.',
                title: 'Check every value',
                body: 'Inspect extracted results in an editable table. Missing fields show “Not found” and require your review.',
              },
              {
                num: '04.',
                title: 'Read plain explanations',
                body: 'See each term explained simply alongside your report’s own reference range and questions for your doctor.',
              },
            ].map((item) => (
              <div key={item.num} className="space-y-2">
                <p className="font-mono text-xs text-teal tabular-nums">
                  {item.num}
                </p>
                <h3 className="text-base font-semibold text-ink">
                  {item.title}
                </h3>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Persistent Safety Notice on Landing Page */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="rounded-xl bg-surface-muted border border-hairline p-5 sm:p-6 flex items-start gap-3.5">
          <ShieldAlert
            className="w-5 h-5 text-ink-muted shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-ink">
              Important safety information
            </p>
            <p className="text-sm text-ink-muted leading-relaxed">
              {FIXED_SAFETY_COPY.footerAndLanding}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
