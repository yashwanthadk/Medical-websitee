import type {
  ConsentRecord,
  FeedbackEntry,
  ReportRecord,
} from './types.ts';

function userKey(userId: string, suffix: 'consent' | 'reports' | 'feedback'): string {
  return `mra:${userId}:${suffix}`;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadConsent(userId: string): ConsentRecord | null {
  if (!userId) return null;
  try {
    return safeParse<ConsentRecord | null>(
      localStorage.getItem(userKey(userId, 'consent')),
      null
    );
  } catch {
    return null;
  }
}

export function saveConsent(userId: string, record: ConsentRecord): void {
  if (!userId) return;
  try {
    localStorage.setItem(userKey(userId, 'consent'), JSON.stringify(record));
  } catch {
    // Storage quota or privacy mode fallback handled gracefully in UI
  }
}

export function clearConsent(userId: string): void {
  if (!userId) return;
  try {
    localStorage.removeItem(userKey(userId, 'consent'));
  } catch {
    // Ignore storage errors
  }
}

export function loadReports(userId: string): ReportRecord[] {
  if (!userId) return [];
  try {
    const parsed = safeParse<ReportRecord[]>(
      localStorage.getItem(userKey(userId, 'reports')),
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReports(userId: string, reports: ReportRecord[]): boolean {
  if (!userId) return false;
  try {
    localStorage.setItem(userKey(userId, 'reports'), JSON.stringify(reports));
    return true;
  } catch {
    // If large preview data URLs overflow localStorage, strip previews and retry
    const compact = reports.map((r) => ({
      ...r,
      fileMeta: { ...r.fileMeta, previewDataUrl: undefined },
    }));
    try {
      localStorage.setItem(userKey(userId, 'reports'), JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function deleteReportFromStorage(
  userId: string,
  reportId: string
): ReportRecord[] {
  if (!userId) return [];
  const updated = loadReports(userId).filter((r) => r.id !== reportId);
  saveReports(userId, updated);
  return updated;
}

export function loadFeedback(userId: string): FeedbackEntry[] {
  if (!userId) return [];
  try {
    const parsed = safeParse<FeedbackEntry[]>(
      localStorage.getItem(userKey(userId, 'feedback')),
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFeedbackEntry(
  userId: string,
  entry: FeedbackEntry
): FeedbackEntry[] {
  if (!userId) return [];
  const current = loadFeedback(userId);
  const next = [entry, ...current];
  try {
    localStorage.setItem(userKey(userId, 'feedback'), JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

/**
 * Deletes all namespaced localStorage records belonging to a user ID
 * (consent, reports, and feedback).
 */
export function clearAllUserData(userId: string): void {
  if (!userId) return;
  try {
    localStorage.removeItem(userKey(userId, 'consent'));
    localStorage.removeItem(userKey(userId, 'reports'));
    localStorage.removeItem(userKey(userId, 'feedback'));
  } catch {
    // Ignore storage errors
  }
}
