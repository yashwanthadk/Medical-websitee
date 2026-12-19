import { getSupabaseClient } from './supabase.ts';
import type {
  BloodReportRecord,
  ConsentRecord,
  FeedbackEntry,
  ImagingReportRecord,
  ReportRecord,
} from './types.ts';

export interface SyncResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

function formatSupabaseError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const pgErr = err as { code?: string; message?: string };
    if (pgErr.code === '42P01') {
      return 'Supabase tables are not set up yet. Run supabase/schema.sql in your Supabase SQL Editor.';
    }
    if (pgErr.code === '42501') {
      return 'Permission denied by Supabase Row Level Security. Make sure you are signed in with a verified account.';
    }
    if (pgErr.message) return pgErr.message;
  }
  if (err instanceof Error) return err.message;
  return 'Could not sync with Supabase.';
}

function mapRowToReport(row: Record<string, unknown>): ReportRecord | null {
  const modality = row.modality;
  if (modality === 'blood') {
    const docMeta = (row.document_meta ?? {}) as BloodReportRecord['documentMeta'];
    return {
      id: String(row.id),
      modality: 'blood',
      createdAt: String(row.created_at),
      mode: row.mode === 'live' ? 'live' : 'mock',
      status: 'explained',
      documentMeta: {
        document_type: docMeta.document_type ?? null,
        report_date: docMeta.report_date ?? null,
        lab_name: docMeta.lab_name ?? null,
        patient_name: docMeta.patient_name ?? null,
      },
      fileMeta: (row.file_meta ?? {
        fileName: 'report.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 0,
      }) as BloodReportRecord['fileMeta'],
      items: (Array.isArray(row.items) ? row.items : []) as BloodReportRecord['items'],
      unreadable_sections: (Array.isArray(row.unreadable_sections)
        ? row.unreadable_sections
        : []) as string[],
      explanation: row.explanation as BloodReportRecord['explanation'],
      reviewFlags: (Array.isArray(row.review_flags)
        ? row.review_flags
        : []) as BloodReportRecord['reviewFlags'],
      needsClinicianReview: Boolean(row.needs_clinician_review),
      reviewedByClinician: Boolean(row.reviewed_by_clinician),
      reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
    };
  }

  if (modality === 'xray' || modality === 'ecg') {
    return {
      id: String(row.id),
      modality,
      createdAt: String(row.created_at),
      mode: row.mode === 'live' ? 'live' : row.mode === 'mock' ? 'mock' : undefined,
      status: row.status === 'stored_only' ? 'stored_only' : 'text_explained',
      metadata: (row.metadata ?? {
        date: '',
        facilityName: '',
      }) as ImagingReportRecord['metadata'],
      documentMeta: row.document_meta as ImagingReportRecord['documentMeta'],
      fileMeta: (row.file_meta ?? {
        fileName: 'document.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 0,
      }) as ImagingReportRecord['fileMeta'],
      qualityChecks: (Array.isArray(row.quality_checks)
        ? row.quality_checks
        : []) as ImagingReportRecord['qualityChecks'],
      printed_measurements: Array.isArray(row.printed_measurements)
        ? (row.printed_measurements as ImagingReportRecord['printed_measurements'])
        : undefined,
      report_text_sections: Array.isArray(row.report_text_sections)
        ? (row.report_text_sections as ImagingReportRecord['report_text_sections'])
        : undefined,
      unreadable_sections: Array.isArray(row.unreadable_sections)
        ? (row.unreadable_sections as string[])
        : undefined,
      explanation: row.explanation as ImagingReportRecord['explanation'],
      reviewFlags: Array.isArray(row.review_flags)
        ? (row.review_flags as ImagingReportRecord['reviewFlags'])
        : undefined,
      needsClinicianReview: Boolean(row.needs_clinician_review),
      reviewedByClinician: Boolean(row.reviewed_by_clinician),
      reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
    };
  }

  return null;
}

export async function fetchConsentFromSupabase(
  userId: string
): Promise<SyncResult<ConsentRecord | null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { data, error } = await supabase
    .from('consents')
    .select('version, accepted_at, authorized_patient, informational_only')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return { ok: false, error: formatSupabaseError(error) };
  }
  if (!data) return { ok: true, data: null };

  return {
    ok: true,
    data: {
      version: String(data.version),
      acceptedAt: String(data.accepted_at),
      authorizedPatient: Boolean(data.authorized_patient),
      informationalOnly: Boolean(data.informational_only),
    },
  };
}

export async function saveConsentToSupabase(
  userId: string,
  record: ConsentRecord
): Promise<SyncResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { error } = await supabase.from('consents').upsert(
    {
      user_id: userId,
      version: record.version,
      accepted_at: record.acceptedAt,
      authorized_patient: record.authorizedPatient,
      informational_only: record.informationalOnly,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) return { ok: false, error: formatSupabaseError(error) };
  return { ok: true, data: null };
}

export async function deleteConsentFromSupabase(
  userId: string
): Promise<SyncResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { error } = await supabase
    .from('consents')
    .delete()
    .eq('user_id', userId);

  if (error) return { ok: false, error: formatSupabaseError(error) };
  return { ok: true, data: null };
}

export async function fetchReportsFromSupabase(
  userId: string
): Promise<SyncResult<ReportRecord[]>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) return { ok: false, error: formatSupabaseError(error) };

  const mapped = (data ?? [])
    .map((row) => mapRowToReport(row as Record<string, unknown>))
    .filter((r): r is ReportRecord => r !== null);

  return { ok: true, data: mapped };
}

export async function saveReportToSupabase(
  userId: string,
  report: ReportRecord
): Promise<SyncResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  // Strip large inline image data URLs before persisting to Postgres jsonb
  const safeFileMeta = {
    fileName: report.fileMeta.fileName,
    mimeType: report.fileMeta.mimeType,
    sizeBytes: report.fileMeta.sizeBytes,
    width: report.fileMeta.width,
    height: report.fileMeta.height,
  };

  const payload: Record<string, unknown> =
    report.modality === 'blood'
      ? {
          id: report.id,
          user_id: userId,
          modality: report.modality,
          status: report.status,
          mode: report.mode,
          document_meta: report.documentMeta,
          metadata: null,
          file_meta: safeFileMeta,
          items: report.items,
          printed_measurements: null,
          report_text_sections: null,
          unreadable_sections: report.unreadable_sections,
          explanation: report.explanation,
          review_flags: report.reviewFlags,
          quality_checks: null,
          needs_clinician_review: report.needsClinicianReview,
          reviewed_by_clinician: report.reviewedByClinician,
          reviewed_at: report.reviewedAt ?? null,
          created_at: report.createdAt,
        }
      : {
          id: report.id,
          user_id: userId,
          modality: report.modality,
          status: report.status,
          mode: report.mode ?? null,
          document_meta: report.documentMeta ?? null,
          metadata: report.metadata,
          file_meta: safeFileMeta,
          items: null,
          printed_measurements: report.printed_measurements ?? null,
          report_text_sections: report.report_text_sections ?? null,
          unreadable_sections: report.unreadable_sections ?? null,
          explanation: report.explanation ?? null,
          review_flags: report.reviewFlags ?? null,
          quality_checks: report.qualityChecks,
          needs_clinician_review: report.needsClinicianReview,
          reviewed_by_clinician: report.reviewedByClinician,
          reviewed_at: report.reviewedAt ?? null,
          created_at: report.createdAt,
        };

  const { error } = await supabase
    .from('reports')
    .upsert(payload, { onConflict: 'id' });

  if (error) return { ok: false, error: formatSupabaseError(error) };
  return { ok: true, data: null };
}

export async function updateReportReviewInSupabase(
  userId: string,
  reportId: string,
  reviewedAt: string
): Promise<SyncResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { error } = await supabase
    .from('reports')
    .update({
      reviewed_by_clinician: true,
      reviewed_at: reviewedAt,
    })
    .eq('id', reportId)
    .eq('user_id', userId);

  if (error) return { ok: false, error: formatSupabaseError(error) };
  return { ok: true, data: null };
}

export async function deleteReportFromSupabase(
  userId: string,
  reportId: string
): Promise<SyncResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { error } = await supabase
    .from('reports')
    .delete()
    .eq('id', reportId)
    .eq('user_id', userId);

  if (error) return { ok: false, error: formatSupabaseError(error) };
  return { ok: true, data: null };
}

export async function fetchFeedbackFromSupabase(
  userId: string
): Promise<SyncResult<FeedbackEntry[]>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { data, error } = await supabase
    .from('feedback')
    .select('id, report_id, category, message, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) return { ok: false, error: formatSupabaseError(error) };

  const entries: FeedbackEntry[] = (data ?? []).map((row) => ({
    id: String(row.id),
    reportId: row.report_id ? String(row.report_id) : undefined,
    category: row.category as FeedbackEntry['category'],
    message: String(row.message),
    createdAt: String(row.created_at),
  }));

  return { ok: true, data: entries };
}

export async function saveFeedbackToSupabase(
  userId: string,
  entry: FeedbackEntry
): Promise<SyncResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { error } = await supabase.from('feedback').insert({
    id: entry.id,
    user_id: userId,
    report_id: entry.reportId ?? null,
    category: entry.category,
    message: entry.message,
    created_at: entry.createdAt,
  });

  if (error) return { ok: false, error: formatSupabaseError(error) };
  return { ok: true, data: null };
}

export async function deleteAllUserDataFromSupabase(
  userId: string
): Promise<SyncResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const results = await Promise.all([
    supabase.from('feedback').delete().eq('user_id', userId),
    supabase.from('reports').delete().eq('user_id', userId),
    supabase.from('consents').delete().eq('user_id', userId),
  ]);

  const firstError = results.find((r) => r.error)?.error;
  if (firstError) return { ok: false, error: formatSupabaseError(firstError) };
  return { ok: true, data: null };
}
