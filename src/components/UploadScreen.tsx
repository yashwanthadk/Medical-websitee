import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  ALLOWED_MIME_TYPES,
  FIXED_SAFETY_COPY,
  formatFileSize,
  MAX_FILE_SIZE_BYTES,
} from '../lib/safety.ts';
import type {
  AnalysisMode,
  DocumentExtractionResult,
  ExtractionResult,
  Modality,
  QualityCheckResult,
  SavedFileMeta,
} from '../lib/types.ts';
import { ProgressStepper } from './ProgressStepper.tsx';
import { NotEnabledBadge } from './StatusBadge.tsx';

type UploadState = 'idle' | 'validating' | 'processing' | 'completed' | 'failed';

interface UploadScreenProps {
  initialModality: Modality;
  serverMode: AnalysisMode;
  onModalityChange: (modality: Modality) => void;
  onBloodExtracted: (
    extraction: ExtractionResult,
    fileMeta: SavedFileMeta,
    mode: AnalysisMode
  ) => void;
  onDocumentExtracted: (
    modality: 'xray' | 'ecg',
    extraction: DocumentExtractionResult,
    fileMeta: SavedFileMeta,
    qualityChecks: QualityCheckResult[],
    mode: AnalysisMode
  ) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file contents.'));
      }
    };
    reader.onerror = () =>
      reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function measureImageDimensions(
  dataUrl: string
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function runQualityChecks(
  fileMeta: SavedFileMeta,
  kind: 'xray' | 'ecg'
): QualityCheckResult[] {
  const checks: QualityCheckResult[] = [
    {
      label: 'File format',
      passed: (ALLOWED_MIME_TYPES as readonly string[]).includes(
        fileMeta.mimeType
      ),
      detail: `${fileMeta.mimeType} accepted (PDF, JPG, or PNG).`,
    },
    {
      label: 'File size',
      passed: fileMeta.sizeBytes > 0 && fileMeta.sizeBytes <= MAX_FILE_SIZE_BYTES,
      detail: `${formatFileSize(fileMeta.sizeBytes)} (within 10 MB limit).`,
    },
  ];

  if (fileMeta.mimeType.startsWith('image/')) {
    const w = fileMeta.width ?? 0;
    const h = fileMeta.height ?? 0;
    const minSide = kind === 'xray' ? 800 : 600;
    checks.push({
      label: 'Image resolution',
      passed: w >= minSide && h >= minSide,
      detail:
        w > 0 && h > 0
          ? `${w} × ${h} px${w < minSide || h < minSide ? ` (at least ${minSide} px recommended for clear text reading)` : ' — sharp enough for printed text reading'}.`
          : 'Dimensions could not be measured.',
    });
  } else {
    checks.push({
      label: 'Document container',
      passed: true,
      detail: 'PDF document accepted for printed text extraction.',
    });
  }

  return checks;
}

export function UploadScreen({
  initialModality,
  serverMode,
  onModalityChange,
  onBloodExtracted,
  onDocumentExtracted,
}: UploadScreenProps) {
  const modality = initialModality;
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState<SavedFileMeta | null>(null);
  const [selectedDataUrl, setSelectedDataUrl] = useState<string | null>(null);
  const [selectedChecks, setSelectedChecks] = useState<QualityCheckResult[]>([]);

  const resetFileState = () => {
    setUploadState('idle');
    setErrorMessage('');
    setSelectedFile(null);
    setSelectedDataUrl(null);
    setSelectedChecks([]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleTabSwitch = (next: Modality) => {
    if (next === modality) return;
    resetFileState();
    onModalityChange(next);
  };

  const processBloodUpload = async (
    fileMeta: SavedFileMeta,
    dataUrl: string
  ) => {
    setUploadState('processing');
    setErrorMessage('');

    try {
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: dataUrl,
          mimeType: fileMeta.mimeType,
          fileName: fileMeta.fileName,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        mode?: AnalysisMode;
        data?: ExtractionResult;
        error?: string;
      } | null;

      if (!response.ok || !payload?.data) {
        throw new Error(
          payload?.error ||
            'Could not extract results from this file. Please try a clearer PDF, JPG, or PNG.'
        );
      }

      setUploadState('completed');
      onBloodExtracted(
        payload.data,
        fileMeta,
        payload.mode === 'live' ? 'live' : 'mock'
      );
    } catch (err) {
      setUploadState('failed');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while processing the file.'
      );
    }
  };

  const processDocumentUpload = async (
    targetModality: 'xray' | 'ecg',
    fileMeta: SavedFileMeta,
    dataUrl: string,
    checks: QualityCheckResult[]
  ) => {
    setUploadState('processing');
    setErrorMessage('');

    try {
      const response = await fetch('/api/extract-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modality: targetModality,
          fileBase64: dataUrl,
          mimeType: fileMeta.mimeType,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        mode?: AnalysisMode;
        data?: DocumentExtractionResult;
        error?: string;
      } | null;

      if (!response.ok || !payload?.data) {
        throw new Error(
          payload?.error ||
            'Could not read the printed text from this file. Please try a clearer PDF, JPG, or PNG.'
        );
      }

      setUploadState('completed');
      onDocumentExtracted(
        targetModality,
        payload.data,
        fileMeta,
        checks,
        payload.mode === 'live' ? 'live' : 'mock'
      );
    } catch (err) {
      setUploadState('failed');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while reading printed text.'
      );
    }
  };

  const handleLoadSampleBloodReport = async () => {
    setErrorMessage('');
    setUploadState('processing');
    try {
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ useSample: true }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: ExtractionResult;
        error?: string;
      } | null;

      if (!response.ok || !payload?.data) {
        throw new Error(
          payload?.error || 'Could not load the sample blood report.'
        );
      }

      const sampleMeta: SavedFileMeta = {
        fileName: 'sample_blood_panel_nov2026.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 248_320,
      };
      setSelectedFile(sampleMeta);
      setUploadState('completed');
      onBloodExtracted(payload.data, sampleMeta, 'mock');
    } catch (err) {
      setUploadState('failed');
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load sample report.'
      );
    }
  };

  const handleLoadSampleDocument = async (
    targetModality: 'xray' | 'ecg',
    sampleNoText = false
  ) => {
    setErrorMessage('');
    setUploadState('processing');
    try {
      const response = await fetch('/api/extract-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modality: targetModality,
          useSample: true,
          sampleNoText,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: DocumentExtractionResult;
        error?: string;
      } | null;

      if (!response.ok || !payload?.data) {
        throw new Error(
          payload?.error ||
            `Could not load the sample ${targetModality === 'xray' ? 'X-ray' : 'ECG'} printout.`
        );
      }

      const sampleMeta: SavedFileMeta = {
        fileName: sampleNoText
          ? `sample_${targetModality}_labels_only.png`
          : `sample_${targetModality}_report.pdf`,
        mimeType: sampleNoText ? 'image/png' : 'application/pdf',
        sizeBytes: sampleNoText ? 412_800 : 196_480,
      };
      const checks: QualityCheckResult[] = [
        {
          label: 'File format',
          passed: true,
          detail: `${sampleMeta.mimeType} accepted (sample demonstration file).`,
        },
        {
          label: 'File size',
          passed: true,
          detail: `${formatFileSize(sampleMeta.sizeBytes)} (within 10 MB limit).`,
        },
      ];
      setSelectedFile(sampleMeta);
      setUploadState('completed');
      onDocumentExtracted(
        targetModality,
        payload.data,
        sampleMeta,
        checks,
        'mock'
      );
    } catch (err) {
      setUploadState('failed');
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load sample document.'
      );
    }
  };

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setErrorMessage('');
    setUploadState('validating');

    const mime = file.type;
    if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(mime)) {
      setSelectedFile(null);
      setSelectedDataUrl(null);
      setUploadState('failed');
      setErrorMessage(
        `Unsupported file type (${mime || 'unknown'}). Please upload a PDF, JPG, or PNG file.`
      );
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setSelectedDataUrl(null);
      setUploadState('failed');
      setErrorMessage('This file appears to be empty. Please pick another file.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null);
      setSelectedDataUrl(null);
      setUploadState('failed');
      setErrorMessage(
        `This file is ${formatFileSize(file.size)}, which exceeds the 10 MB limit. Please upload a smaller PDF, JPG, or PNG.`
      );
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      let dims: { width: number; height: number } | null = null;
      if (mime.startsWith('image/')) {
        dims = await measureImageDimensions(dataUrl);
      }

      const fileMeta: SavedFileMeta = {
        fileName: file.name,
        mimeType: mime,
        sizeBytes: file.size,
        width: dims?.width,
        height: dims?.height,
        previewDataUrl:
          mime.startsWith('image/') && file.size <= 1_800_000
            ? dataUrl
            : undefined,
      };

      setSelectedFile(fileMeta);
      setSelectedDataUrl(dataUrl);

      if (modality === 'blood') {
        await processBloodUpload(fileMeta, dataUrl);
      } else {
        const checks = runQualityChecks(fileMeta, modality);
        setSelectedChecks(checks);
        await processDocumentUpload(modality, fileMeta, dataUrl, checks);
      }
    } catch (err) {
      setUploadState('failed');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not read the uploaded file. Please try again.'
      );
    }
  };

  const docName =
    modality === 'blood'
      ? 'blood report'
      : modality === 'xray'
        ? 'X-ray report'
        : 'ECG printout';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <ProgressStepper current="upload" />

      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Upload your medical report
          </h1>
          <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
            {FIXED_SAFETY_COPY.upload}
          </p>
        </div>

        {/* Modality Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Report modality"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-surface-muted rounded-lg border border-hairline"
        >
          {(
            [
              { id: 'blood', label: 'Blood report' },
              { id: 'xray', label: 'X-ray' },
              { id: 'ecg', label: 'ECG' },
            ] as const
          ).map((tab) => {
            const active = modality === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => handleTabSwitch(tab.id)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                  active
                    ? 'bg-surface text-teal shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Printed-report-text notice for X-ray / ECG */}
        {modality !== 'blood' && (
          <div className="rounded-xl bg-surface border border-hairline p-5 space-y-2.5">
            <NotEnabledBadge />
            <p className="text-sm text-ink-muted leading-relaxed">
              {modality === 'xray'
                ? 'Printed report text mode: reads only the written text, labels, Findings, Impression, and sign-off printed on your X-ray document. It never interprets the X-ray picture itself.'
                : 'Printed report text mode: reads only the printed measurements (such as HR, PR, QRS, QT, QTc) and written report text on your ECG printout. It never reads or interprets the ECG waveform itself.'}
            </p>
          </div>
        )}

        {/* Mock Mode notice */}
        {serverMode === 'mock' && (
          <div className="rounded-xl bg-surface-muted border border-hairline px-4 py-3 flex items-start gap-2.5 text-sm text-ink-muted">
            <Info
              className="w-4 h-4 text-teal shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              <strong className="text-ink font-medium">Mock mode active:</strong>{' '}
              No Gemini API key is configured, so uploading a valid PDF/JPG/PNG
              (or choosing a sample button below) demonstrates the full workflow
              with realistic sample printed text.
            </span>
          </div>
        )}

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0] ?? null;
            void handleFileSelected(dropped);
          }}
          className={`rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
            dragActive
              ? 'border-teal bg-teal-soft/50'
              : uploadState === 'failed'
                ? 'border-crimson/50 bg-crimson-soft/40'
                : uploadState === 'completed'
                  ? 'border-sage/50 bg-sage-soft/40'
                  : 'border-hairline bg-surface hover:border-teal/50'
          }`}
          aria-label="File upload dropzone"
        >
          <input
            ref={inputRef}
            id="report-file-input"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="sr-only"
            onChange={(e) => {
              const chosen = e.target.files?.[0] ?? null;
              void handleFileSelected(chosen);
            }}
          />

          <div className="max-w-lg mx-auto space-y-4">
            {uploadState === 'validating' || uploadState === 'processing' ? (
              <Loader2
                className="w-9 h-9 text-teal animate-spin mx-auto"
                aria-hidden="true"
              />
            ) : uploadState === 'completed' ? (
              <CheckCircle2
                className="w-9 h-9 text-sage mx-auto"
                aria-hidden="true"
              />
            ) : uploadState === 'failed' ? (
              <AlertCircle
                className="w-9 h-9 text-crimson mx-auto"
                aria-hidden="true"
              />
            ) : (
              <UploadCloud
                className="w-9 h-9 text-teal mx-auto"
                aria-hidden="true"
              />
            )}

            <div className="space-y-1">
              <p className="text-base font-medium text-ink" role="status">
                {uploadState === 'idle' &&
                  `Drag and drop your ${docName} here`}
                {uploadState === 'validating' &&
                  'Validating file type and size...'}
                {uploadState === 'processing' &&
                  (modality === 'blood'
                    ? 'Extracting printed values from your report...'
                    : 'Reading printed text and measurements from your document...')}
                {uploadState === 'completed' &&
                  (selectedFile
                    ? `Uploaded: ${selectedFile.fileName}`
                    : 'File ready')}
                {uploadState === 'failed' && 'Upload could not be completed'}
              </p>

              <p className="text-sm text-ink-muted">
                Accepts PDF, JPG, or PNG · Max 10 MB
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg bg-crimson-soft border border-crimson/20 px-4 py-3 text-sm text-crimson text-left"
              >
                {errorMessage}
              </div>
            )}

            {selectedFile && uploadState === 'completed' && (
              <div className="inline-flex items-center gap-2 text-xs text-ink-muted bg-surface px-3 py-1.5 rounded-md border border-hairline">
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[200px]">
                  {selectedFile.fileName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatFileSize(selectedFile.sizeBytes)}
                </span>
                <button
                  type="button"
                  onClick={resetFileState}
                  aria-label="Remove selected file"
                  className="ml-1 text-ink-muted hover:text-crimson cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <label
                htmlFor="report-file-input"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors min-h-[44px] cursor-pointer focus-within:ring-2 focus-within:ring-teal"
              >
                {uploadState === 'completed' ? 'Replace file' : 'Choose file'}
              </label>

              {modality === 'blood' &&
                uploadState !== 'processing' &&
                uploadState !== 'validating' && (
                  <button
                    type="button"
                    onClick={() => void handleLoadSampleBloodReport()}
                    className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
                  >
                    Try sample blood report
                  </button>
                )}

              {modality !== 'blood' &&
                uploadState !== 'processing' &&
                uploadState !== 'validating' && (
                  <button
                    type="button"
                    onClick={() => void handleLoadSampleDocument(modality, false)}
                    className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
                  >
                    {modality === 'xray'
                      ? 'Try sample X-ray report'
                      : 'Try sample ECG printout'}
                  </button>
                )}

              {uploadState === 'failed' && selectedFile && selectedDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    modality === 'blood'
                      ? void processBloodUpload(selectedFile, selectedDataUrl)
                      : void processDocumentUpload(
                          modality,
                          selectedFile,
                          selectedDataUrl,
                          selectedChecks
                        )
                  }
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
                >
                  Retry reading
                </button>
              )}
            </div>

            {modality !== 'blood' &&
              uploadState !== 'processing' &&
              uploadState !== 'validating' && (
                <div>
                  <button
                    type="button"
                    onClick={() => void handleLoadSampleDocument(modality, true)}
                    className="text-xs font-medium text-ink-muted hover:text-teal underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    Or test a sample with no written report text
                  </button>
                </div>
              )}

            <p className="text-xs text-ink-muted sr-only" aria-live="polite">
              Upload status: {uploadState}
            </p>
          </div>
        </div>

        {/* Status state summary row */}
        <div
          aria-label="Upload step state"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted"
        >
          <span>
            Status:{' '}
            <strong className="font-medium text-ink capitalize">
              {uploadState}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>Accepted: PDF, JPG, PNG</span>
          <span aria-hidden="true">·</span>
          <span>Limit: 10 MB</span>
        </div>
      </div>
    </div>
  );
}
