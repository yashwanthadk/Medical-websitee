export type Modality = 'blood' | 'xray' | 'ecg';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type RangeStatus = 'within' | 'outside' | 'unknown';

export type AppRoute =
  | 'landing'
  | 'login'
  | 'consent'
  | 'upload'
  | 'review'
  | 'result'
  | 'history'
  | 'feedback'
  | 'reviewer';

export type AnalysisMode = 'live' | 'mock';

export interface UserSession {
  userId: string;
  email: string;
  isGuest: boolean;
  startedAt: string;
  lastActivityAt: number;
}

export interface ExtractedItem {
  id: string;
  test_name: string | null;
  value: string | null;
  unit: string | null;
  reference_range: string | null;
  page: number;
  confidence: ConfidenceLevel;
  confirmed?: boolean;
}

export interface RawExtractedItem {
  test_name: string | null;
  value: string | null;
  unit: string | null;
  reference_range: string | null;
  page: number;
  confidence: ConfidenceLevel;
}

export interface ExtractionResult {
  document_type: string | null;
  report_date: string | null;
  lab_name: string | null;
  patient_name?: string | null;
  items: RawExtractedItem[];
  unreadable_sections: string[];
}

export interface ExplainedItem {
  test_name: string;
  plain_meaning: string;
  status_vs_report_range: string;
  context_note: string;
}

export interface ExplanationResult {
  explanations: ExplainedItem[];
  questions_for_doctor: string[];
  emergency_note: string;
}

// X-ray & ECG "printed report text" mode types
export interface RawPrintedMeasurement {
  name: string | null;
  value: string | null;
  unit: string | null;
  reference_range: string | null;
  confidence: ConfidenceLevel;
}

export interface PrintedMeasurement extends RawPrintedMeasurement {
  id: string;
  confirmed?: boolean;
}

export interface RawReportTextSection {
  heading: string | null;
  text: string | null;
}

export interface ReportTextSection extends RawReportTextSection {
  id: string;
  confirmed?: boolean;
}

export interface DocumentExtractionResult {
  doc_type: string | null;
  report_date: string | null;
  facility: string | null;
  device_name?: string | null;
  patient_name?: string | null;
  patient_id?: string | null;
  printed_measurements: RawPrintedMeasurement[];
  report_text_sections: RawReportTextSection[];
  unreadable_sections: string[];
}

export interface MeasurementExplanation {
  name: string;
  plain_meaning: string;
  status_vs_printed_range: string;
  context_note: string;
}

export interface SectionExplanation {
  heading: string;
  plain_summary: string;
}

export interface DocumentExplanationResult {
  measurement_explanations: MeasurementExplanation[];
  section_explanations: SectionExplanation[];
  questions_for_doctor: string[];
  emergency_note: string;
  no_written_text_notice?: string | null;
}

export interface ReviewFlag {
  kind:
    | 'unreadable_section'
    | 'missing_value'
    | 'missing_unit'
    | 'missing_range'
    | 'low_confidence'
    | 'conflicting_value'
    | 'missing_report_text';
  label: string;
  detail: string;
}

export interface ImagingMetadata {
  date: string;
  facilityName: string;
  deviceName?: string;
  bodyPart?: string;
  recordingType?: string;
  notes?: string;
}

export interface QualityCheckResult {
  label: string;
  passed: boolean;
  detail: string;
}

export interface SavedFileMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  previewDataUrl?: string;
}

export interface BloodReportRecord {
  id: string;
  modality: 'blood';
  createdAt: string;
  mode: AnalysisMode;
  status: 'explained';
  documentMeta: {
    document_type: string | null;
    report_date: string | null;
    lab_name: string | null;
    patient_name: string | null;
  };
  fileMeta: SavedFileMeta;
  items: ExtractedItem[];
  unreadable_sections: string[];
  explanation: ExplanationResult;
  reviewFlags: ReviewFlag[];
  needsClinicianReview: boolean;
  reviewedByClinician: boolean;
  reviewedAt?: string;
}

export interface ImagingReportRecord {
  id: string;
  modality: 'xray' | 'ecg';
  createdAt: string;
  mode?: AnalysisMode;
  status: 'text_explained' | 'stored_only';
  metadata: ImagingMetadata;
  documentMeta?: {
    doc_type: string | null;
    report_date: string | null;
    facility: string | null;
    device_name: string | null;
    patient_name: string | null;
    patient_id: string | null;
  };
  fileMeta: SavedFileMeta;
  qualityChecks: QualityCheckResult[];
  printed_measurements?: PrintedMeasurement[];
  report_text_sections?: ReportTextSection[];
  unreadable_sections?: string[];
  explanation?: DocumentExplanationResult;
  reviewFlags?: ReviewFlag[];
  needsClinicianReview: boolean;
  reviewedByClinician: boolean;
  reviewedAt?: string;
}

export type ReportRecord = BloodReportRecord | ImagingReportRecord;

export interface ConsentRecord {
  version: string;
  acceptedAt: string;
  authorizedPatient: boolean;
  informationalOnly: boolean;
}

export type FeedbackCategory =
  | 'Extraction error'
  | 'Unclear explanation'
  | 'Safety concern'
  | 'Other';

export interface FeedbackEntry {
  id: string;
  reportId?: string;
  category: FeedbackCategory;
  message: string;
  createdAt: string;
}

export interface PendingReviewSession {
  fileMeta: SavedFileMeta;
  mode: AnalysisMode;
  extraction: ExtractionResult;
  items: ExtractedItem[];
}

export interface PendingDocumentReviewSession {
  modality: 'xray' | 'ecg';
  fileMeta: SavedFileMeta;
  qualityChecks: QualityCheckResult[];
  mode: AnalysisMode;
  extraction: DocumentExtractionResult;
  measurements: PrintedMeasurement[];
  sections: ReportTextSection[];
}
