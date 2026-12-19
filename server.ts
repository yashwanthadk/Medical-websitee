import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  buildMockDocumentExplanation,
  buildMockExplanation,
  MOCK_BLOOD_EXTRACTION,
  MOCK_ECG_EXTRACTION,
  MOCK_NO_TEXT_EXTRACTION,
  MOCK_XRAY_EXTRACTION,
} from './src/lib/mockData.ts';
import {
  ALLOWED_MIME_TYPES,
  FIXED_SAFETY_COPY,
  MAX_FILE_SIZE_BYTES,
} from './src/lib/safety.ts';
import type {
  ConfidenceLevel,
  DocumentExplanationResult,
  DocumentExtractionResult,
  ExplanationResult,
  ExtractionResult,
  RawExtractedItem,
  RawPrintedMeasurement,
  RawReportTextSection,
} from './src/lib/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';

function hasConfiguredApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 8);
}

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isValidConfidence(val: unknown): val is ConfidenceLevel {
  return val === 'high' || val === 'medium' || val === 'low';
}

function asNullableString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateExtraction(raw: unknown): ExtractionResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) return null;

  const items: RawExtractedItem[] = [];
  for (const entry of obj.items) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }
    const row = entry as Record<string, unknown>;
    const pageNum = Number(row.page);
    if (!Number.isFinite(pageNum) || pageNum < 1) return null;
    if (!isValidConfidence(row.confidence)) return null;

    items.push({
      test_name: asNullableString(row.test_name),
      value: asNullableString(row.value),
      unit: asNullableString(row.unit),
      reference_range: asNullableString(row.reference_range),
      page: Math.floor(pageNum),
      confidence: row.confidence,
    });
  }

  if (items.length === 0) return null;

  const unreadable = Array.isArray(obj.unreadable_sections)
    ? obj.unreadable_sections
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
    : [];

  return {
    document_type: asNullableString(obj.document_type),
    report_date: asNullableString(obj.report_date),
    lab_name: asNullableString(obj.lab_name),
    patient_name: asNullableString(obj.patient_name),
    items,
    unreadable_sections: unreadable,
  };
}

function validateExplanation(raw: unknown): ExplanationResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.explanations) || obj.explanations.length === 0) {
    return null;
  }

  const explanations = [];
  for (const entry of obj.explanations) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }
    const row = entry as Record<string, unknown>;
    if (
      typeof row.test_name !== 'string' ||
      typeof row.plain_meaning !== 'string' ||
      typeof row.status_vs_report_range !== 'string' ||
      typeof row.context_note !== 'string'
    ) {
      return null;
    }
    explanations.push({
      test_name: row.test_name.trim(),
      plain_meaning: row.plain_meaning.trim(),
      status_vs_report_range: row.status_vs_report_range.trim(),
      context_note: row.context_note.trim(),
    });
  }

  if (
    !Array.isArray(obj.questions_for_doctor) ||
    obj.questions_for_doctor.length < 1
  ) {
    return null;
  }
  const questions = obj.questions_for_doctor
    .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
    .map((q) => q.trim())
    .slice(0, 5);

  if (questions.length === 0) return null;

  const emergencyNote =
    typeof obj.emergency_note === 'string' && obj.emergency_note.trim()
      ? obj.emergency_note.trim()
      : FIXED_SAFETY_COPY.emergency;

  return {
    explanations,
    questions_for_doctor: questions,
    emergency_note: emergencyNote,
  };
}

const EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    document_type: { type: ['string', 'null'] },
    report_date: { type: ['string', 'null'] },
    lab_name: { type: ['string', 'null'] },
    patient_name: { type: ['string', 'null'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          test_name: { type: ['string', 'null'] },
          value: { type: ['string', 'null'] },
          unit: { type: ['string', 'null'] },
          reference_range: { type: ['string', 'null'] },
          page: { type: 'integer' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: [
          'test_name',
          'value',
          'unit',
          'reference_range',
          'page',
          'confidence',
        ],
      },
    },
    unreadable_sections: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'document_type',
    'report_date',
    'lab_name',
    'patient_name',
    'items',
    'unreadable_sections',
  ],
};

const EXPLANATION_SCHEMA = {
  type: 'object',
  properties: {
    explanations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          test_name: { type: 'string' },
          plain_meaning: { type: 'string' },
          status_vs_report_range: { type: 'string' },
          context_note: { type: 'string' },
        },
        required: [
          'test_name',
          'plain_meaning',
          'status_vs_report_range',
          'context_note',
        ],
      },
    },
    questions_for_doctor: {
      type: 'array',
      items: { type: 'string' },
    },
    emergency_note: { type: 'string' },
  },
  required: ['explanations', 'questions_for_doctor', 'emergency_note'],
};

const DOCUMENT_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    doc_type: { type: ['string', 'null'] },
    report_date: { type: ['string', 'null'] },
    facility: { type: ['string', 'null'] },
    device_name: { type: ['string', 'null'] },
    patient_name: { type: ['string', 'null'] },
    patient_id: { type: ['string', 'null'] },
    printed_measurements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: ['string', 'null'] },
          value: { type: ['string', 'null'] },
          unit: { type: ['string', 'null'] },
          reference_range: { type: ['string', 'null'] },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['name', 'value', 'unit', 'reference_range', 'confidence'],
      },
    },
    report_text_sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: ['string', 'null'] },
          text: { type: ['string', 'null'] },
        },
        required: ['heading', 'text'],
      },
    },
    unreadable_sections: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'doc_type',
    'report_date',
    'facility',
    'device_name',
    'patient_name',
    'patient_id',
    'printed_measurements',
    'report_text_sections',
    'unreadable_sections',
  ],
};

const DOCUMENT_EXPLANATION_SCHEMA = {
  type: 'object',
  properties: {
    measurement_explanations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          plain_meaning: { type: 'string' },
          status_vs_printed_range: { type: 'string' },
          context_note: { type: 'string' },
        },
        required: [
          'name',
          'plain_meaning',
          'status_vs_printed_range',
          'context_note',
        ],
      },
    },
    section_explanations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          plain_summary: { type: 'string' },
        },
        required: ['heading', 'plain_summary'],
      },
    },
    questions_for_doctor: {
      type: 'array',
      items: { type: 'string' },
    },
    emergency_note: { type: 'string' },
  },
  required: [
    'measurement_explanations',
    'section_explanations',
    'questions_for_doctor',
    'emergency_note',
  ],
};

function validateDocumentExtraction(
  raw: unknown
): DocumentExtractionResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (
    !Array.isArray(obj.printed_measurements) ||
    !Array.isArray(obj.report_text_sections)
  ) {
    return null;
  }

  const printed_measurements: RawPrintedMeasurement[] = [];
  for (const entry of obj.printed_measurements) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }
    const row = entry as Record<string, unknown>;
    if (!isValidConfidence(row.confidence)) return null;
    printed_measurements.push({
      name: asNullableString(row.name),
      value: asNullableString(row.value),
      unit: asNullableString(row.unit),
      reference_range: asNullableString(row.reference_range),
      confidence: row.confidence,
    });
  }

  const report_text_sections: RawReportTextSection[] = [];
  for (const entry of obj.report_text_sections) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }
    const row = entry as Record<string, unknown>;
    report_text_sections.push({
      heading: asNullableString(row.heading),
      text: asNullableString(row.text),
    });
  }

  const unreadable_sections = Array.isArray(obj.unreadable_sections)
    ? obj.unreadable_sections
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
    : [];

  return {
    doc_type: asNullableString(obj.doc_type),
    report_date: asNullableString(obj.report_date),
    facility: asNullableString(obj.facility),
    device_name: asNullableString(obj.device_name),
    patient_name: asNullableString(obj.patient_name),
    patient_id: asNullableString(obj.patient_id),
    printed_measurements,
    report_text_sections,
    unreadable_sections,
  };
}

function validateDocumentExplanation(
  raw: unknown,
  hasWrittenText: boolean
): DocumentExplanationResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (
    !Array.isArray(obj.measurement_explanations) ||
    !Array.isArray(obj.section_explanations) ||
    !Array.isArray(obj.questions_for_doctor)
  ) {
    return null;
  }

  const measurement_explanations = [];
  for (const entry of obj.measurement_explanations) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }
    const row = entry as Record<string, unknown>;
    if (
      typeof row.name !== 'string' ||
      typeof row.plain_meaning !== 'string' ||
      typeof row.status_vs_printed_range !== 'string' ||
      typeof row.context_note !== 'string'
    ) {
      return null;
    }
    measurement_explanations.push({
      name: row.name.trim(),
      plain_meaning: row.plain_meaning.trim(),
      status_vs_printed_range: row.status_vs_printed_range.trim(),
      context_note: row.context_note.trim(),
    });
  }

  const section_explanations = [];
  for (const entry of obj.section_explanations) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }
    const row = entry as Record<string, unknown>;
    if (
      typeof row.heading !== 'string' ||
      typeof row.plain_summary !== 'string'
    ) {
      return null;
    }
    section_explanations.push({
      heading: row.heading.trim(),
      plain_summary: row.plain_summary.trim(),
    });
  }

  const questions_for_doctor = obj.questions_for_doctor
    .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
    .map((q) => q.trim())
    .slice(0, 5);

  if (questions_for_doctor.length === 0) return null;

  return {
    measurement_explanations,
    section_explanations: hasWrittenText ? section_explanations : [],
    questions_for_doctor,
    emergency_note: FIXED_SAFETY_COPY.emergency,
    no_written_text_notice: hasWrittenText
      ? null
      : FIXED_SAFETY_COPY.noWrittenTextFallback,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/status', (_req, res) => {
    res.json({
      mode: hasConfiguredApiKey() ? 'live' : 'mock',
    });
  });

  app.post('/api/extract', async (req, res) => {
    try {
      const { fileBase64, mimeType, fileName, useSample } = (req.body ??
        {}) as {
        fileBase64?: string;
        mimeType?: string;
        fileName?: string;
        useSample?: boolean;
      };

      // Explicit sample demo trigger always returns mock sample report
      if (useSample === true) {
        res.json({
          mode: 'mock',
          data: MOCK_BLOOD_EXTRACTION,
        });
        return;
      }

      if (
        !mimeType ||
        !(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)
      ) {
        res.status(400).json({
          error:
            'Unsupported file format. Please upload a PDF, JPG, or PNG document.',
        });
        return;
      }

      if (!fileBase64 || typeof fileBase64 !== 'string') {
        res.status(400).json({
          error: 'No file content was received. Please select a file again.',
        });
        return;
      }

      const cleanBase64 = fileBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (approxBytes === 0 || approxBytes > MAX_FILE_SIZE_BYTES) {
        res.status(400).json({
          error: 'File must be non-empty and no larger than 10 MB.',
        });
        return;
      }

      // Run in Mock Mode if no API key is configured
      if (!hasConfiguredApiKey()) {
        await new Promise((r) => setTimeout(r, 700));
        res.json({
          mode: 'mock',
          data: {
            ...MOCK_BLOOD_EXTRACTION,
            document_type:
              MOCK_BLOOD_EXTRACTION.document_type ||
              (fileName ? `Sample for ${fileName}` : 'Blood Report'),
          },
        });
        return;
      }

      // PROTOTYPE ONLY. In production, move this call to a secure server-side API. Never expose provider keys in the browser.
      const ai = getGeminiClient();
      const contentBlock =
        mimeType === 'application/pdf'
          ? {
              type: 'document' as const,
              mime_type: mimeType,
              data: cleanBase64,
            }
          : {
              type: 'image' as const,
              mime_type: mimeType,
              data: cleanBase64,
            };

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are a careful medical laboratory document extraction assistant. Extract ONLY text and values that are visibly printed in the attached blood report. Never infer, calculate, convert, or invent any test, value, unit, reference range, lab name, date, or patient name. Use null for anything missing or absent. Set confidence to "low" whenever text is blurry, cropped, handwritten, faint, or ambiguous. Record any unreadable or cut-off areas in unreadable_sections. Return strictly valid JSON matching the schema.',
        input: [
          contentBlock,
          {
            type: 'text',
            text: 'Extract the blood report metadata and every visibly printed test row with its exact value, unit, printed reference range, 1-based page number, and extraction confidence ("high", "medium", or "low"). Do not add any test not printed on the document. Use null for any missing field.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: EXTRACTION_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(422).json({
          error:
            'The extraction service returned an empty response. Please try a clearer scan or photo of the blood report.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(422).json({
          error:
            'The extraction response was not valid JSON and was rejected for safety. Please retry with a clearer document.',
        });
        return;
      }

      const validated = validateExtraction(parsed);
      if (!validated) {
        res.status(422).json({
          error:
            'The extracted data did not match the required safety format (or no blood test rows were found). Please upload a legible blood report.',
        });
        return;
      }

      res.json({
        mode: 'live',
        data: validated,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected extraction error.';
      console.error('Extraction endpoint error:', message);
      res.status(502).json({
        error:
          'Unable to process this document right now. Please check your file and try again.',
      });
    }
  });

  app.post('/api/explain', async (req, res) => {
    try {
      const { confirmedItems, forceMock } = (req.body ?? {}) as {
        confirmedItems?: RawExtractedItem[];
        forceMock?: boolean;
      };

      if (!Array.isArray(confirmedItems) || confirmedItems.length === 0) {
        res.status(400).json({
          error:
            'Please confirm at least one extracted blood test row before continuing.',
        });
        return;
      }

      const sanitizedItems: RawExtractedItem[] = confirmedItems.map((item) => ({
        test_name: asNullableString(item.test_name),
        value: asNullableString(item.value),
        unit: asNullableString(item.unit),
        reference_range: asNullableString(item.reference_range),
        page:
          Number.isFinite(Number(item.page)) && Number(item.page) >= 1
            ? Math.floor(Number(item.page))
            : 1,
        confidence: isValidConfidence(item.confidence)
          ? item.confidence
          : 'medium',
      }));

      // Run in Mock Mode if no key is configured or if user ran a sample report
      if (forceMock === true || !hasConfiguredApiKey()) {
        await new Promise((r) => setTimeout(r, 600));
        res.json({
          mode: 'mock',
          data: buildMockExplanation(sanitizedItems),
        });
        return;
      }

      // PROTOTYPE ONLY. In production, move this call to a secure server-side API. Never expose provider keys in the browser.
      const ai = getGeminiClient();

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: [
          'You write calm, plain-language educational explanations of confirmed blood report values for adults.',
          'Write at roughly a 9th-grade reading level and briefly explain any medical terms.',
          'STRICT SAFETY RULES:',
          '1. Do NOT diagnose or name any disease or medical condition as a possibility for the user.',
          '2. Do NOT reassure the user that a serious condition is absent.',
          '3. Do NOT recommend starting, stopping, or changing any medication, supplement, or dose.',
          '4. Compare each value ONLY against the reference_range provided in that row. NEVER compare against any external or universal reference range.',
          '5. If reference_range is null/empty for a test, status_vs_report_range MUST be exactly "Cannot determine from this report."',
          '6. Always remind the reader that results should be discussed with a qualified clinician.',
          '7. Generate 3 to 5 neutral, practical questions_for_doctor based ONLY on the provided rows.',
          `8. Set emergency_note to: "${FIXED_SAFETY_COPY.emergency}"`,
        ].join('\n'),
        input: [
          {
            type: 'text',
            text: `Produce one explanation object per item (in the exact same order) using ONLY these user-confirmed blood report rows:\n${JSON.stringify(sanitizedItems, null, 2)}`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: EXPLANATION_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(422).json({
          error:
            'The explanation service returned an empty response. Please try again.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(422).json({
          error:
            'The explanation response was malformed and was rejected for safety. Please try again.',
        });
        return;
      }

      const validated = validateExplanation(parsed);
      if (!validated) {
        res.status(422).json({
          error:
            'The explanation output did not meet the required safety schema. Please try again.',
        });
        return;
      }

      res.json({
        mode: 'live',
        data: validated,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected explanation error.';
      console.error('Explanation endpoint error:', message);
      res.status(502).json({
        error:
          'Unable to generate plain-language explanations right now. Please try again.',
      });
    }
  });

  // Step 1 (X-ray & ECG printed report text mode): Extract ONLY printed text
  app.post('/api/extract-document', async (req, res) => {
    try {
      const { modality, fileBase64, mimeType, useSample, sampleNoText } =
        (req.body ?? {}) as {
          modality?: 'xray' | 'ecg';
          fileBase64?: string;
          mimeType?: string;
          useSample?: boolean;
          sampleNoText?: boolean;
        };

      if (modality !== 'xray' && modality !== 'ecg') {
        res.status(400).json({
          error: 'Invalid document modality. Expected X-ray or ECG.',
        });
        return;
      }

      if (useSample === true) {
        const sampleData = sampleNoText
          ? MOCK_NO_TEXT_EXTRACTION[modality]
          : modality === 'ecg'
            ? MOCK_ECG_EXTRACTION
            : MOCK_XRAY_EXTRACTION;
        res.json({ mode: 'mock', data: sampleData });
        return;
      }

      if (
        !mimeType ||
        !(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)
      ) {
        res.status(400).json({
          error:
            'Unsupported file format. Please upload a PDF, JPG, or PNG document.',
        });
        return;
      }

      if (!fileBase64 || typeof fileBase64 !== 'string') {
        res.status(400).json({
          error: 'No file content was received. Please select a file again.',
        });
        return;
      }

      const cleanBase64 = fileBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (approxBytes === 0 || approxBytes > MAX_FILE_SIZE_BYTES) {
        res.status(400).json({
          error: 'File must be non-empty and no larger than 10 MB.',
        });
        return;
      }

      if (!hasConfiguredApiKey()) {
        await new Promise((r) => setTimeout(r, 700));
        res.json({
          mode: 'mock',
          data:
            modality === 'ecg' ? MOCK_ECG_EXTRACTION : MOCK_XRAY_EXTRACTION,
        });
        return;
      }

      // PROTOTYPE ONLY. In production, move this call to a secure server-side API. Never expose provider keys in the browser.
      const ai = getGeminiClient();
      const contentBlock =
        mimeType === 'application/pdf'
          ? {
              type: 'document' as const,
              mime_type: mimeType,
              data: cleanBase64,
            }
          : {
              type: 'image' as const,
              mime_type: mimeType,
              data: cleanBase64,
            };

      const docLabel = modality === 'ecg' ? 'ECG printout' : 'X-ray report';
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: [
          `You are a strict OCR/text extraction assistant for a ${docLabel}.`,
          'Extract ONLY printed text that is visibly printed on the document.',
          'ABSOLUTE SAFETY RULES:',
          '1. NEVER read or interpret the X-ray picture or ECG waveform/tracing for findings, rhythms, or abnormalities.',
          '2. NEVER derive, measure, calculate, or estimate any number from the tracing or image pixels.',
          '3. Extract: doc_type, report_date, facility, device_name (if printed), patient_name (if printed, so the UI can mask it), patient_id (MRN/accession if printed, so the UI can mask it), printed_measurements (e.g., Heart Rate, PR, QRS, QT, QTc or printed exposure/label values), report_text_sections (any printed Findings, Impression, Interpretation, Automated Printout Text, or Sign-off text), and unreadable_sections.',
          '4. Use null for anything not printed. Never invent values, units, or reference ranges.',
          '5. If a printed value or word is blurry, faint, or uncertain, set confidence to "low".',
          '6. If there is NO written report text section printed on the document, return report_text_sections as an empty array [].',
          '7. Return strictly valid JSON matching the schema.',
        ].join('\n'),
        input: [
          contentBlock,
          {
            type: 'text',
            text: `Transcribe ONLY the visibly printed text, metadata, printed measurements, and written report sections from this ${docLabel}. Do NOT inspect or describe the X-ray image or ECG waveform itself.`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DOCUMENT_EXTRACTION_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(422).json({
          error:
            'The document reader returned an empty response. Please try a clearer image or PDF.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(422).json({
          error:
            'The document reader response was not valid JSON and was rejected for safety.',
        });
        return;
      }

      const validated = validateDocumentExtraction(parsed);
      if (!validated) {
        res.status(422).json({
          error:
            'The extracted document data did not match the required safety format.',
        });
        return;
      }

      res.json({
        mode: 'live',
        data: validated,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unexpected document extraction error.';
      console.error('Document extraction error:', message);
      res.status(502).json({
        error:
          'Unable to read the printed text from this document right now. Please try again.',
      });
    }
  });

  // Step 2 (X-ray & ECG printed report text mode): Explain ONLY confirmed printed fields
  app.post('/api/explain-document', async (req, res) => {
    try {
      const { modality, confirmedMeasurements, confirmedSections, forceMock } =
        (req.body ?? {}) as {
          modality?: 'xray' | 'ecg';
          confirmedMeasurements?: RawPrintedMeasurement[];
          confirmedSections?: RawReportTextSection[];
          forceMock?: boolean;
        };

      if (modality !== 'xray' && modality !== 'ecg') {
        res.status(400).json({
          error: 'Invalid document modality. Expected X-ray or ECG.',
        });
        return;
      }

      const sanitizedMeasurements: RawPrintedMeasurement[] = Array.isArray(
        confirmedMeasurements
      )
        ? confirmedMeasurements.map((m) => ({
            name: asNullableString(m.name),
            value: asNullableString(m.value),
            unit: asNullableString(m.unit),
            reference_range: asNullableString(m.reference_range),
            confidence: isValidConfidence(m.confidence)
              ? m.confidence
              : 'medium',
          }))
        : [];

      const sanitizedSections: RawReportTextSection[] = Array.isArray(
        confirmedSections
      )
        ? confirmedSections
            .map((s) => ({
              heading: asNullableString(s.heading),
              text: asNullableString(s.text),
            }))
            .filter((s) => Boolean(s.text))
        : [];

      const hasWrittenText = sanitizedSections.length > 0;

      if (forceMock === true || !hasConfiguredApiKey()) {
        await new Promise((r) => setTimeout(r, 600));
        res.json({
          mode: 'mock',
          data: buildMockDocumentExplanation(
            modality,
            sanitizedMeasurements,
            sanitizedSections
          ),
        });
        return;
      }

      // PROTOTYPE ONLY. In production, move this call to a secure server-side API. Never expose provider keys in the browser.
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: [
          `You explain the printed text from an ${modality === 'ecg' ? 'ECG printout' : 'X-ray written report'} in simple, plain words (about a 9th-grade reading level).`,
          'STRICT SAFETY RULES:',
          '1. Explain each printed measurement in simple words: say what it measures and how it compares to its printed reference_range ONLY (if null/missing, state "Cannot determine — no reference range was printed on this document.").',
          '2. Explain each written report section sentence in simpler words, staying strictly close to the report’s own wording.',
          '3. Do NOT add findings that are not written in the provided text.',
          '4. Do NOT say whether the X-ray image or ECG waveform looks normal or abnormal.',
          '5. Do NOT name any disease or state that a condition is absent.',
          '6. Do NOT recommend medicines, supplements, or dose changes.',
          '7. If report_text_sections is empty, return section_explanations as [].',
          '8. Provide 3 to 5 neutral questions_for_doctor based ONLY on the printed text and measurements.',
          `9. Set emergency_note to: "${FIXED_SAFETY_COPY.emergency}"`,
        ].join('\n'),
        input: [
          {
            type: 'text',
            text: `Produce plain-language explanations using ONLY these confirmed printed fields:\n${JSON.stringify(
              {
                printed_measurements: sanitizedMeasurements,
                report_text_sections: sanitizedSections,
              },
              null,
              2
            )}`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DOCUMENT_EXPLANATION_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(422).json({
          error:
            'The explanation service returned an empty response. Please try again.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(422).json({
          error:
            'The explanation response was malformed and was rejected for safety.',
        });
        return;
      }

      const validated = validateDocumentExplanation(parsed, hasWrittenText);
      if (!validated) {
        res.status(422).json({
          error:
            'The explanation output did not match the required safety schema.',
        });
        return;
      }

      res.json({
        mode: 'live',
        data: validated,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unexpected document explanation error.';
      console.error('Document explanation error:', message);
      res.status(502).json({
        error:
          'Unable to explain the printed text right now. Please try again.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Medical Report Analyzer running at http://localhost:${PORT} (${hasConfiguredApiKey() ? 'Live Gemini mode' : 'Mock Mode — no GEMINI_API_KEY set'})`
    );
  });
}

startServer();
