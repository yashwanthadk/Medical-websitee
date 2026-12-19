import { evaluateAgainstReportRange, FIXED_SAFETY_COPY } from './safety.ts';
import type {
  DocumentExplanationResult,
  DocumentExtractionResult,
  ExplainedItem,
  ExplanationResult,
  ExtractionResult,
  MeasurementExplanation,
  RawExtractedItem,
  RawPrintedMeasurement,
  RawReportTextSection,
  SectionExplanation,
} from './types.ts';

export const MOCK_BLOOD_EXTRACTION: ExtractionResult = {
  document_type: 'Comprehensive Metabolic & Lipid Blood Panel',
  report_date: '2026-11-14',
  lab_name: 'Oakridge Clinical Diagnostics (Sample Lab)',
  patient_name: 'Jordan Rivera',
  items: [
    {
      test_name: 'Hemoglobin',
      value: '14.1',
      unit: 'g/dL',
      reference_range: '13.5 - 17.5',
      page: 1,
      confidence: 'high',
    },
    {
      test_name: 'White Blood Cell Count (WBC)',
      value: '6.4',
      unit: 'K/uL',
      reference_range: '4.0 - 11.0',
      page: 1,
      confidence: 'high',
    },
    {
      test_name: 'Platelets',
      value: '242',
      unit: 'K/uL',
      reference_range: '150 - 400',
      page: 1,
      confidence: 'high',
    },
    {
      test_name: 'Sodium',
      value: '139',
      unit: 'mmol/L',
      reference_range: '136 - 145',
      page: 1,
      confidence: 'high',
    },
    {
      test_name: 'Fasting Glucose',
      value: '108',
      unit: 'mg/dL',
      reference_range: '70 - 99',
      page: 1,
      confidence: 'high',
    },
    {
      test_name: 'LDL Cholesterol',
      value: '148',
      unit: 'mg/dL',
      reference_range: '0 - 100',
      page: 2,
      confidence: 'high',
    },
    {
      test_name: 'Vitamin D, 25-Hydroxy',
      value: '29',
      unit: 'ng/mL',
      reference_range: '30 - 100',
      page: 2,
      confidence: 'low',
    },
    {
      test_name: 'C-Reactive Protein (CRP)',
      value: '2.4',
      unit: null,
      reference_range: null,
      page: 2,
      confidence: 'medium',
    },
  ],
  unreadable_sections: [
    'Page 2 bottom margin note was slightly faded and could not be read reliably.',
  ],
};

export const MOCK_ECG_EXTRACTION: DocumentExtractionResult = {
  doc_type: '12-Lead Resting ECG Printout',
  report_date: '2026-11-18',
  facility: 'Cedar Park Outpatient Clinic (Sample)',
  device_name: 'MAC 2000 Resting ECG System',
  patient_name: 'Alex Morgan',
  patient_id: 'MRN-482917',
  printed_measurements: [
    {
      name: 'Heart Rate',
      value: '74',
      unit: 'bpm',
      reference_range: '60 - 100',
      confidence: 'high',
    },
    {
      name: 'PR Interval',
      value: '168',
      unit: 'ms',
      reference_range: '120 - 200',
      confidence: 'high',
    },
    {
      name: 'QRS Duration',
      value: '92',
      unit: 'ms',
      reference_range: '70 - 110',
      confidence: 'high',
    },
    {
      name: 'QT Interval',
      value: '396',
      unit: 'ms',
      reference_range: null,
      confidence: 'medium',
    },
    {
      name: 'QTc Interval',
      value: '441',
      unit: 'ms',
      reference_range: '350 - 450',
      confidence: 'low',
    },
  ],
  report_text_sections: [
    {
      heading: 'Automated Printout Text',
      text: 'Measurements were recorded while resting at 25 mm/s paper speed. Unconfirmed machine printout — requires clinician review.',
    },
    {
      heading: 'Sign-off',
      text: 'Pending physician confirmation and comparison with prior clinic records.',
    },
  ],
  unreadable_sections: [
    'Top-right corner timestamp on the thermal paper printout was partially faded.',
  ],
};

export const MOCK_XRAY_EXTRACTION: DocumentExtractionResult = {
  doc_type: 'Chest X-ray Written Report (Sample)',
  report_date: '2026-11-10',
  facility: 'Harborview Diagnostic Imaging (Sample)',
  device_name: 'DigitalDiagnost C90',
  patient_name: 'Sam Patel',
  patient_id: 'ACC-903412',
  printed_measurements: [
    {
      name: 'Exposure Index',
      value: '320',
      unit: null,
      reference_range: null,
      confidence: 'high',
    },
    {
      name: 'Cardiothoracic Ratio (Printed Note)',
      value: '0.47',
      unit: null,
      reference_range: null,
      confidence: 'low',
    },
  ],
  report_text_sections: [
    {
      heading: 'Findings',
      text: 'Two standard views (PA and lateral) were taken while standing. The written note states that the lungs, ribs, and surrounding soft tissues were visualized clearly for comparison.',
    },
    {
      heading: 'Impression',
      text: 'Report text recommends discussing these printed notes alongside prior imaging and clinical history at a follow-up visit.',
    },
    {
      heading: 'Sign-off',
      text: 'Signed electronically by Radiology Department (Sample Record).',
    },
  ],
  unreadable_sections: [
    'Lower-left technical calibration stamp was cropped at the page edge.',
  ],
};

export const MOCK_NO_TEXT_EXTRACTION: Record<
  'xray' | 'ecg',
  DocumentExtractionResult
> = {
  xray: {
    doc_type: 'X-ray Image File (No Written Report Attached)',
    report_date: '2026-11-18',
    facility: null,
    device_name: null,
    patient_name: 'Jordan Lee',
    patient_id: 'IMG-771204',
    printed_measurements: [
      {
        name: 'View Label',
        value: 'AP',
        unit: null,
        reference_range: null,
        confidence: 'high',
      },
    ],
    report_text_sections: [],
    unreadable_sections: [],
  },
  ecg: {
    doc_type: 'ECG Image Printout (Labels Only)',
    report_date: '2026-11-18',
    facility: null,
    device_name: 'Resting ECG Recorder',
    patient_name: 'Jordan Lee',
    patient_id: 'ECG-551092',
    printed_measurements: [
      {
        name: 'Heart Rate',
        value: '78',
        unit: 'bpm',
        reference_range: '60 - 100',
        confidence: 'high',
      },
      {
        name: 'PR Interval',
        value: '162',
        unit: 'ms',
        reference_range: '120 - 200',
        confidence: 'medium',
      },
    ],
    report_text_sections: [],
    unreadable_sections: [],
  },
};

const BLOOD_TEST_GLOSSARY: Record<
  string,
  { meaning: string; context: string }
> = {
  hemoglobin: {
    meaning:
      'Hemoglobin is a protein inside your red blood cells that carries oxygen from your lungs to the rest of your body.',
    context:
      'Everyday factors like hydration, altitude, and nutrition can influence this reading. A clinician interprets it alongside your other blood counts and personal history.',
  },
  'white blood cell count': {
    meaning:
      'White blood cells are part of your body’s natural defense system. This test counts how many are in a small sample of blood.',
    context:
      'Counts can shift from day to day due to recent stress, strenuous exercise, minor illness, or normal individual variation.',
  },
  wbc: {
    meaning:
      'White blood cells are part of your body’s natural defense system. This test counts how many are in a small sample of blood.',
    context:
      'Counts can shift from day to day due to recent stress, strenuous exercise, minor illness, or normal individual variation.',
  },
  platelet: {
    meaning:
      'Platelets are tiny cell fragments that help your blood clump together when you have a cut or bruise.',
    context:
      'Numbers can move slightly between lab visits depending on hydration, recent illness, and normal body rhythms.',
  },
  sodium: {
    meaning:
      'Sodium is a mineral (an electrolyte) that helps balance the amount of water in your body and supports nerve and muscle signals.',
    context:
      'Fluid intake, sweating, and diet can affect short-term sodium levels. Your doctor looks at electrolytes together as a group.',
  },
  glucose: {
    meaning:
      'Glucose is a type of sugar in your blood that your body uses for everyday energy.',
    context:
      'Readings depend heavily on whether you had anything to eat or drink before the blood draw, as well as sleep and stress.',
  },
  ldl: {
    meaning:
      'LDL cholesterol measures a type of lipid (fat-carrying particle) circulating in your blood.',
    context:
      'Diet, physical activity, genetics, and fasting time before the lab draw can all shape cholesterol numbers over time.',
  },
  'vitamin d': {
    meaning:
      'Vitamin D helps your body absorb calcium and supports everyday bone and muscle function.',
    context:
      'Levels often vary with season, sunlight exposure, skin tone, and diet. A clinician can explain what range makes sense for your situation.',
  },
  'c-reactive protein': {
    meaning:
      'C-reactive protein (CRP) is a general protein made by the liver that can change when the body is responding to irritation or physical strain.',
    context:
      'Because this is a very general marker, it can shift for many harmless reasons like hard exercise, poor sleep, or a recent minor bump or bug.',
  },
  crp: {
    meaning:
      'C-reactive protein (CRP) is a general protein made by the liver that can change when the body is responding to irritation or physical strain.',
    context:
      'Because this is a very general marker, it can shift for many harmless reasons like hard exercise, poor sleep, or a recent minor bump or bug.',
  },
};

const IMAGING_MEASUREMENT_GLOSSARY: Record<string, string> = {
  'heart rate':
    'Heart rate is how many times your heart beats in one minute when the printout was captured.',
  'pr interval':
    'The PR interval measures the short time (in milliseconds) it takes an electrical signal to travel from the upper part of the heart to the lower part.',
  qrs:
    'QRS duration measures how long (in milliseconds) the electrical signal takes to move across the main lower chambers of the heart.',
  qtc:
    'QTc is a heart-rate-adjusted timing measurement (in milliseconds) printed by the ECG machine to describe the reset phase between beats.',
  'qt interval':
    'The QT interval measures the timing (in milliseconds) between the start of one heartbeat’s main electrical wave and the end of its reset wave.',
  'exposure index':
    'Exposure index is a technical camera setting number that tells the imaging team how much X-ray light reached the digital sensor.',
  cardiothoracic:
    'Cardiothoracic ratio is a printed proportion comparing the width printed on the report to the width of the chest frame. Only your doctor can interpret what it means for you.',
  'view label':
    'This label simply names the angle from which the picture was taken (for example, AP means front-to-back, and PA means back-to-front).',
};

function findGlossaryEntry(testName: string): {
  meaning: string;
  context: string;
} {
  const lower = testName.toLowerCase();
  for (const [key, entry] of Object.entries(BLOOD_TEST_GLOSSARY)) {
    if (lower.includes(key)) {
      return entry;
    }
  }
  return {
    meaning: `"${testName}" is a lab measurement printed on your report. It reflects a specific marker measured in your blood sample on the date of collection.`,
    context:
      'Lab values can shift based on timing, hydration, recent meals, exercise, and individual biology. Discuss this specific term with your healthcare provider for personalized context.',
  };
}

function findImagingMeasurementMeaning(name: string): string {
  const lower = name.toLowerCase();
  for (const [key, text] of Object.entries(IMAGING_MEASUREMENT_GLOSSARY)) {
    if (lower.includes(key)) {
      return text;
    }
  }
  return `"${name}" is a printed label or measurement taken directly from the text on your document.`;
}

function simplifyReportSentence(text: string): string {
  const cleaned = text.trim();
  if (!cleaned) return '';
  return `In plain words, the written note says: ${cleaned
    .replace(/\bPA and lateral\b/gi, 'back-to-front and side')
    .replace(/\bvisualized\b/gi, 'shown')
    .replace(/\bprior imaging\b/gi, 'earlier scans')
    .replace(/\bclinician review\b/gi, 'a doctor checking it')
    .replace(/\bpending physician confirmation\b/gi, 'waiting for a doctor to confirm it')
    .replace(/\belectronically\b/gi, 'digitally')
    .replace(/\bmm\/s\b/gi, 'millimeters per second')} (This summary stays close to the printed wording and adds no outside findings.)`;
}

/**
 * Builds deterministic, strictly non-diagnostic plain-language explanations
 * from the exact user-confirmed items when running in Mock Mode.
 */
export function buildMockExplanation(
  confirmedItems: RawExtractedItem[]
): ExplanationResult {
  const outsideNames: string[] = [];
  const missingRangeNames: string[] = [];
  const missingUnitNames: string[] = [];

  const explanations: ExplainedItem[] = confirmedItems.map((item) => {
    const label = item.test_name?.trim() || 'Unnamed test';
    const glossary = findGlossaryEntry(label);
    const hasRange = Boolean(item.reference_range?.trim());
    const hasUnit = Boolean(item.unit?.trim());
    const status = evaluateAgainstReportRange(item.value, item.reference_range);

    if (!hasUnit) missingUnitNames.push(label);
    if (!hasRange) missingRangeNames.push(label);

    let statusText = 'Cannot determine from this report.';
    if (hasRange && item.value?.trim()) {
      if (status === 'within') {
        statusText = `Your reported value (${item.value}${hasUnit ? ` ${item.unit}` : ''}) falls within the reference range printed on your report (${item.reference_range}). This does not replace a clinician’s review.`;
      } else if (status === 'outside') {
        outsideNames.push(label);
        statusText = `Your reported value (${item.value}${hasUnit ? ` ${item.unit}` : ''}) is outside the reference range printed on your report (${item.reference_range}). A single number outside a range is not a diagnosis.`;
      } else {
        statusText =
          'Cannot determine from this report because the value or reference range format could not be compared directly.';
      }
    }

    return {
      test_name: label,
      plain_meaning: glossary.meaning,
      status_vs_report_range: statusText,
      context_note: `${glossary.context} Please review these results with a qualified clinician.`,
    };
  });

  const questions: string[] = [];
  if (outsideNames.length > 0) {
    questions.push(
      `My report lists ${outsideNames.slice(0, 3).join(', ')} outside the lab's printed range—what could cause that for me personally?`
    );
  }
  if (missingRangeNames.length > 0) {
    questions.push(
      `There was no reference range printed for ${missingRangeNames[0]}—which reference range applies to my sample?`
    );
  }
  if (missingUnitNames.length > 0) {
    questions.push(
      `The unit for ${missingUnitNames[0]} was missing from my copy—can your office confirm the exact unit used by the lab?`
    );
  }
  questions.push(
    'Were these samples affected by whether I fasted, my hydration level, or the time of day?'
  );
  questions.push(
    'Looking at my full report together with my health history, do any of these readings warrant a repeat lab test later?'
  );
  questions.push(
    'Are there any everyday habits or follow-up steps we should discuss based on these numbers?'
  );

  return {
    explanations,
    questions_for_doctor: questions.slice(0, 5),
    emergency_note: FIXED_SAFETY_COPY.emergency,
  };
}

/**
 * Builds mock plain-language explanations strictly from printed measurements
 * and written report text sections for X-ray and ECG documents.
 */
export function buildMockDocumentExplanation(
  modality: 'xray' | 'ecg',
  measurements: RawPrintedMeasurement[],
  sections: RawReportTextSection[]
): DocumentExplanationResult {
  const docLabel = modality === 'xray' ? 'X-ray report' : 'ECG printout';
  const nonEmptySections = sections.filter((s) => Boolean(s.text?.trim()));
  const outsideNames: string[] = [];
  const lowConfNames: string[] = [];

  const measurement_explanations: MeasurementExplanation[] = measurements.map(
    (m) => {
      const label = m.name?.trim() || 'Printed label';
      const hasRange = Boolean(m.reference_range?.trim());
      const hasUnit = Boolean(m.unit?.trim());
      const status = evaluateAgainstReportRange(m.value, m.reference_range);

      if (m.confidence === 'low') lowConfNames.push(label);

      let statusText = 'Cannot determine — no reference range was printed on this document.';
      if (hasRange && m.value?.trim()) {
        if (status === 'within') {
          statusText = `The printed value (${m.value}${hasUnit ? ` ${m.unit}` : ''}) is within the printed range (${m.reference_range}).`;
        } else if (status === 'outside') {
          outsideNames.push(label);
          statusText = `The printed value (${m.value}${hasUnit ? ` ${m.unit}` : ''}) is outside the printed range (${m.reference_range}). Only your doctor can interpret what that means.`;
        } else {
          statusText = 'Cannot determine from the printed text format.';
        }
      }

      return {
        name: label,
        plain_meaning: findImagingMeasurementMeaning(label),
        status_vs_printed_range: statusText,
        context_note:
          'This explains only the printed label text. The image or tracing itself was not interpreted.',
      };
    }
  );

  const section_explanations: SectionExplanation[] = nonEmptySections.map(
    (s) => ({
      heading: s.heading?.trim() || 'Written report text',
      plain_summary: simplifyReportSentence(s.text ?? ''),
    })
  );

  const questions: string[] = [];
  if (nonEmptySections.length === 0) {
    questions.push(
      `This ${docLabel} did not include a written interpretation—can you explain the findings from the original study?`
    );
  } else {
    questions.push(
      `Can you walk me through the written "${nonEmptySections[0].heading || 'report'}" section in plain terms for my health history?`
    );
  }
  if (outsideNames.length > 0) {
    questions.push(
      `The printed measurement ${outsideNames.join(', ')} appears outside the printed range—should we review or recheck it?`
    );
  }
  if (lowConfNames.length > 0) {
    questions.push(
      `The printed label for ${lowConfNames[0]} looked faint on my copy—can your office confirm the exact number?`
    );
  }
  questions.push(
    `Has a clinician compared this ${docLabel} with any earlier tests or scans in my chart?`
  );
  questions.push(
    'What follow-up steps or next visits should we plan based on this official report?'
  );

  return {
    measurement_explanations,
    section_explanations,
    questions_for_doctor: questions.slice(0, 5),
    emergency_note: FIXED_SAFETY_COPY.emergency,
    no_written_text_notice:
      nonEmptySections.length === 0
        ? FIXED_SAFETY_COPY.noWrittenTextFallback
        : null,
  };
}
