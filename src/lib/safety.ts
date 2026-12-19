import type {
  BloodReportRecord,
  ExtractedItem,
  ImagingReportRecord,
  PrintedMeasurement,
  RangeStatus,
  ReportTextSection,
  ReviewFlag,
} from './types.ts';

export const CONSENT_VERSION = '1.0';

export const FIXED_SAFETY_COPY = {
  footerAndLanding:
    'This tool provides general information from your document. It does not diagnose conditions, recommend treatment, or replace a qualified healthcare professional. It is not an emergency service.',
  upload:
    'Please upload only documents you are authorized to share. Do not upload documents that include information you do not want processed.',
  results:
    'Please review every value against your original report. If anything looks different, ask your clinician.',
  emergency:
    'If you have severe or sudden symptoms such as chest pain, difficulty breathing, fainting, or confusion, seek emergency care immediately. Do not wait for this tool.',
  imageBadge: 'AI interpretation of images: not yet enabled.',
  imagingBanner:
    'This explains the written text on your document. It does not read the X-ray or ECG image for findings.',
  imagingSafety:
    'This tool explains the written text on your document. It does not diagnose conditions, recommend treatment, or replace a qualified healthcare professional. It is not an emergency service.',
  noWrittenTextFallback:
    'This tool can read the printed labels on this image, but it cannot interpret the picture itself. Ask the doctor who issued this report to explain the findings.',
} as const;

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function maskPatientName(name: string | null | undefined): string {
  if (!name || !name.trim()) return 'Not listed';
  return name
    .trim()
    .split(/\s+/)
    .map((part) => {
      if (part.length <= 1) return `${part}***`;
      return `${part[0]}***`;
    })
    .join(' ');
}

export function maskIdentifier(identifier: string | null | undefined): string {
  if (!identifier || !identifier.trim()) return 'Not listed';
  const trimmed = identifier.trim();
  if (trimmed.length <= 4) return '****';
  return `***${trimmed.slice(-3)}`;
}

function parseNumericValue(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '');
  const match = cleaned.match(/^[<>≤≥]?\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) ? n : null;
}

/**
 * Compares a reported numeric value strictly against the report's own printed
 * reference range. Never compares against any external/universal range.
 */
export function evaluateAgainstReportRange(
  valueRaw: string | null | undefined,
  rangeRaw: string | null | undefined
): RangeStatus {
  if (!valueRaw || !valueRaw.trim() || !rangeRaw || !rangeRaw.trim()) {
    return 'unknown';
  }

  const value = parseNumericValue(valueRaw);
  if (value === null) return 'unknown';

  const normalized = rangeRaw
    .trim()
    .replace(/,/g, '')
    .replace(/[–—]/g, '-')
    .replace(/\bto\b/gi, '-');

  // Pattern: "13.5 - 17.5" or "0-100"
  const bandMatch = normalized.match(
    /(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)/
  );
  if (bandMatch) {
    const low = Number(bandMatch[1]);
    const high = Number(bandMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return value >= low && value <= high ? 'within' : 'outside';
    }
  }

  // Pattern: "< 200" or "<= 100" or "less than 100"
  const upperMatch = normalized.match(
    /^(?:<|<=|≤|under|below|less than)\s*(-?\d+(?:\.\d+)?)$/i
  );
  if (upperMatch) {
    const max = Number(upperMatch[1]);
    const inclusive = normalized.includes('<=') || normalized.includes('≤');
    if (Number.isFinite(max)) {
      if (inclusive) return value <= max ? 'within' : 'outside';
      return value < max ? 'within' : 'outside';
    }
  }

  // Pattern: "> 40" or ">= 60" or "greater than 40"
  const lowerMatch = normalized.match(
    /^(?:>|>=|≥|over|above|greater than)\s*(-?\d+(?:\.\d+)?)$/i
  );
  if (lowerMatch) {
    const min = Number(lowerMatch[1]);
    const inclusive = normalized.includes('>=') || normalized.includes('≥');
    if (Number.isFinite(min)) {
      if (inclusive) return value >= min ? 'within' : 'outside';
      return value > min ? 'within' : 'outside';
    }
  }

  return 'unknown';
}

export function isItemMissingFields(item: ExtractedItem): boolean {
  return (
    !item.test_name?.trim() ||
    !item.value?.trim() ||
    !item.unit?.trim() ||
    !item.reference_range?.trim()
  );
}

export function itemRequiresConfirmation(item: ExtractedItem): boolean {
  return item.confidence === 'low' || isItemMissingFields(item);
}

export function isMeasurementMissingFields(item: PrintedMeasurement): boolean {
  return (
    !item.name?.trim() ||
    !item.value?.trim() ||
    !item.unit?.trim()
  );
}

export function measurementRequiresConfirmation(
  item: PrintedMeasurement
): boolean {
  return item.confidence === 'low' || isMeasurementMissingFields(item);
}

export function deriveReviewFlags(
  items: ExtractedItem[],
  unreadableSections: string[]
): ReviewFlag[] {
  const flags: ReviewFlag[] = [];

  for (const section of unreadableSections) {
    if (section.trim()) {
      flags.push({
        kind: 'unreadable_section',
        label: 'Unclear scan or section',
        detail: section.trim(),
      });
    }
  }

  const seenByName = new Map<string, string[]>();

  for (const item of items) {
    const name = item.test_name?.trim() || 'Unnamed test';
    const key = name.toLowerCase();
    const val = item.value?.trim() || '';
    if (item.test_name?.trim()) {
      const list = seenByName.get(key) ?? [];
      list.push(val);
      seenByName.set(key, list);
    }

    if (!item.value?.trim()) {
      flags.push({
        kind: 'missing_value',
        label: 'Missing value',
        detail: `${name} (page ${item.page}): value was not found in the document.`,
      });
    }
    if (!item.unit?.trim()) {
      flags.push({
        kind: 'missing_unit',
        label: 'Missing unit',
        detail: `${name} (page ${item.page}): unit was not found in the document.`,
      });
    }
    if (!item.reference_range?.trim()) {
      flags.push({
        kind: 'missing_range',
        label: 'Missing reference range',
        detail: `${name} (page ${item.page}): no reference range printed, so range status cannot be determined.`,
      });
    }
    if (item.confidence === 'low') {
      flags.push({
        kind: 'low_confidence',
        label: 'Low confidence extraction',
        detail: `${name} (page ${item.page}): text appeared blurry or ambiguous and was confirmed during review.`,
      });
    }
  }

  for (const [key, vals] of seenByName.entries()) {
    const uniqueVals = Array.from(new Set(vals.filter(Boolean)));
    if (vals.length > 1 && uniqueVals.length > 1) {
      flags.push({
        kind: 'conflicting_value',
        label: 'Conflicting duplicate values',
        detail: `Test "${key}" appears multiple times with different values (${uniqueVals.join(', ')}). Check the original report.`,
      });
    }
  }

  return flags;
}

export function deriveDocumentReviewFlags(
  measurements: PrintedMeasurement[],
  sections: ReportTextSection[],
  unreadableSections: string[]
): ReviewFlag[] {
  const flags: ReviewFlag[] = [];

  for (const section of unreadableSections) {
    if (section.trim()) {
      flags.push({
        kind: 'unreadable_section',
        label: 'Unclear print or section',
        detail: section.trim(),
      });
    }
  }

  for (const item of measurements) {
    const name = item.name?.trim() || 'Unnamed measurement';
    if (!item.value?.trim()) {
      flags.push({
        kind: 'missing_value',
        label: 'Missing measurement value',
        detail: `${name}: printed value was not found.`,
      });
    }
    if (!item.unit?.trim()) {
      flags.push({
        kind: 'missing_unit',
        label: 'Missing unit',
        detail: `${name}: printed unit was not found.`,
      });
    }
    if (!item.reference_range?.trim()) {
      flags.push({
        kind: 'missing_range',
        label: 'No printed reference range',
        detail: `${name}: no reference range was printed on the document.`,
      });
    }
    if (item.confidence === 'low') {
      flags.push({
        kind: 'low_confidence',
        label: 'Low confidence reading',
        detail: `${name}: text looked blurry or faint and required confirmation.`,
      });
    }
  }

  const nonEmptySections = sections.filter((s) => Boolean(s.text?.trim()));
  if (nonEmptySections.length === 0) {
    flags.push({
      kind: 'missing_report_text',
      label: 'No written report text found',
      detail: FIXED_SAFETY_COPY.noWrittenTextFallback,
    });
  }

  return flags;
}

export function buildBloodReportTextExport(report: BloodReportRecord): string {
  const lines: string[] = [
    'MEDICAL REPORT ANALYZER — PLAIN-LANGUAGE SUMMARY',
    '================================================',
    '',
    FIXED_SAFETY_COPY.footerAndLanding,
    '',
    `Report Date: ${report.documentMeta.report_date || 'Not found'}`,
    `Lab Name: ${report.documentMeta.lab_name || 'Not found'}`,
    `Patient Name: ${maskPatientName(report.documentMeta.patient_name)}`,
    `Saved On: ${new Date(report.createdAt).toLocaleString()}`,
    `Source Mode: ${report.mode === 'mock' ? 'Mock Mode (sample data)' : 'Live extraction'}`,
    '',
    FIXED_SAFETY_COPY.results,
    '',
    'EXTRACTED RESULTS',
    '-----------------',
  ];

  report.items.forEach((item, index) => {
    const status = evaluateAgainstReportRange(item.value, item.reference_range);
    const statusLabel =
      status === 'within'
        ? 'Within range'
        : status === 'outside'
          ? 'Outside range'
          : 'Cannot determine (no reference range)';
    const exp = report.explanation.explanations[index];

    lines.push(
      `${index + 1}. ${item.test_name || 'Not found'} — ${item.value || 'Not found'} ${item.unit || '(unit Not found)'} | Report range: ${item.reference_range || 'Not found'} | Page ${item.page} | Status: ${statusLabel}`
    );
    if (exp) {
      lines.push(`   What it measures: ${exp.plain_meaning}`);
      lines.push(`   Compared to report range: ${exp.status_vs_report_range}`);
      lines.push(`   General context: ${exp.context_note}`);
    }
    lines.push('');
  });

  if (report.reviewFlags.length > 0) {
    lines.push('REVIEW FLAGS');
    lines.push('------------');
    report.reviewFlags.forEach((flag) => {
      lines.push(`- ${flag.label}: ${flag.detail}`);
    });
    lines.push('');
  }

  lines.push('QUESTIONS TO ASK YOUR DOCTOR');
  lines.push('----------------------------');
  report.explanation.questions_for_doctor.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q}`);
  });
  lines.push('');
  lines.push('EMERGENCY WARNING');
  lines.push('-----------------');
  lines.push(FIXED_SAFETY_COPY.emergency);

  return lines.join('\n');
}

export function buildImagingReportTextExport(
  report: ImagingReportRecord
): string {
  const modalityLabel = report.modality === 'xray' ? 'X-ray' : 'ECG';
  const lines: string[] = [
    `MEDICAL REPORT ANALYZER — ${modalityLabel.toUpperCase()} PRINTED REPORT TEXT SUMMARY`,
    '================================================================',
    '',
    FIXED_SAFETY_COPY.imageBadge,
    FIXED_SAFETY_COPY.imagingBanner,
    '',
    `Document Type: ${report.documentMeta?.doc_type || modalityLabel}`,
    `Report Date: ${report.documentMeta?.report_date || report.metadata.date || 'Not found'}`,
    `Facility: ${report.documentMeta?.facility || report.metadata.facilityName || 'Not found'}`,
    `Device / Machine: ${report.documentMeta?.device_name || report.metadata.deviceName || 'Not printed'}`,
    `Patient Name (masked): ${maskPatientName(report.documentMeta?.patient_name)}`,
    `Patient ID (masked): ${maskIdentifier(report.documentMeta?.patient_id)}`,
    `File Name: ${report.fileMeta.fileName} (${formatFileSize(report.fileMeta.sizeBytes)})`,
    '',
  ];

  if (report.printed_measurements && report.printed_measurements.length > 0) {
    lines.push('PRINTED MEASUREMENTS');
    lines.push('--------------------');
    report.printed_measurements.forEach((m, i) => {
      const status = evaluateAgainstReportRange(m.value, m.reference_range);
      const statusLabel =
        status === 'within'
          ? 'Within printed range'
          : status === 'outside'
            ? 'Outside printed range'
            : 'Cannot determine';
      lines.push(
        `${i + 1}. ${m.name || 'Not found'} — ${m.value || 'Not found'} ${m.unit || '(unit Not found)'} | Printed range: ${m.reference_range || 'Not found'} | Status: ${statusLabel} | Confidence: ${m.confidence}`
      );
      const exp = report.explanation?.measurement_explanations[i];
      if (exp) {
        lines.push(`   What it measures: ${exp.plain_meaning}`);
        lines.push(`   Compared to printed range: ${exp.status_vs_printed_range}`);
        lines.push(`   Note: ${exp.context_note}`);
      }
      lines.push('');
    });
  }

  lines.push('WRITTEN REPORT TEXT & PLAIN-LANGUAGE EXPLANATION');
  lines.push('------------------------------------------------');
  const sections = (report.report_text_sections ?? []).filter((s) =>
    Boolean(s.text?.trim())
  );
  if (sections.length === 0) {
    lines.push(FIXED_SAFETY_COPY.noWrittenTextFallback);
    lines.push('');
  } else {
    sections.forEach((sec, i) => {
      lines.push(`[${sec.heading || 'Section'}]`);
      lines.push(`Printed text: ${sec.text}`);
      const exp = report.explanation?.section_explanations[i];
      if (exp) {
        lines.push(`In simpler words: ${exp.plain_summary}`);
      }
      lines.push('');
    });
  }

  if (
    report.explanation?.questions_for_doctor &&
    report.explanation.questions_for_doctor.length > 0
  ) {
    lines.push('QUESTIONS TO ASK YOUR DOCTOR');
    lines.push('----------------------------');
    report.explanation.questions_for_doctor.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q}`);
    });
    lines.push('');
  }

  lines.push('EMERGENCY WARNING');
  lines.push('-----------------');
  lines.push(FIXED_SAFETY_COPY.emergency);
  lines.push('');
  lines.push(FIXED_SAFETY_COPY.imagingSafety);

  return lines.join('\n');
}
