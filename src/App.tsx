import { useCallback, useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { ConsentScreen } from './components/ConsentScreen.tsx';
import { DocumentReviewScreen } from './components/DocumentReviewScreen.tsx';
import { FeedbackModal } from './components/FeedbackModal.tsx';
import { FeedbackScreen } from './components/FeedbackScreen.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { HistoryScreen } from './components/HistoryScreen.tsx';
import { ImagingResultView } from './components/ImagingResultView.tsx';
import { LandingScreen } from './components/LandingScreen.tsx';
import { LoginScreen, type AuthMode } from './components/LoginScreen.tsx';
import { ResultScreen } from './components/ResultScreen.tsx';
import { ReviewerQueueScreen } from './components/ReviewerQueueScreen.tsx';
import { ReviewScreen } from './components/ReviewScreen.tsx';
import { SessionTimeoutModal } from './components/SessionTimeoutModal.tsx';
import { UploadScreen } from './components/UploadScreen.tsx';
import {
  clearSession,
  createGuestSession,
  GUEST_BANNER_COPY,
  INACTIVITY_TIMEOUT_MS,
  INACTIVITY_WARNING_MS,
  isSupabaseConfigured,
  loadSession,
  removeAccountRecord,
  restoreSupabaseSession,
  touchSessionActivity,
} from './lib/auth.ts';
import {
  deleteAllUserDataFromSupabase,
  deleteConsentFromSupabase,
  deleteReportFromSupabase,
  fetchConsentFromSupabase,
  fetchFeedbackFromSupabase,
  fetchReportsFromSupabase,
  saveConsentToSupabase,
  saveFeedbackToSupabase,
  saveReportToSupabase,
  updateReportReviewInSupabase,
} from './lib/supabaseData.ts';
import {
  deriveDocumentReviewFlags,
  deriveReviewFlags,
  itemRequiresConfirmation,
  measurementRequiresConfirmation,
} from './lib/safety.ts';
import {
  clearAllUserData,
  clearConsent,
  deleteReportFromStorage,
  loadConsent,
  loadFeedback,
  loadReports,
  saveConsent,
  saveFeedbackEntry,
  saveReports,
} from './lib/storage.ts';
import type {
  AnalysisMode,
  AppRoute,
  BloodReportRecord,
  ConsentRecord,
  DocumentExplanationResult,
  DocumentExtractionResult,
  ExtractedItem,
  ExplanationResult,
  ExtractionResult,
  FeedbackCategory,
  FeedbackEntry,
  ImagingReportRecord,
  Modality,
  PendingDocumentReviewSession,
  PendingReviewSession,
  PrintedMeasurement,
  QualityCheckResult,
  ReportRecord,
  ReportTextSection,
  SavedFileMeta,
  UserSession,
} from './lib/types.ts';

const VALID_ROUTES: readonly AppRoute[] = [
  'landing',
  'login',
  'consent',
  'upload',
  'review',
  'result',
  'history',
  'feedback',
  'reviewer',
];

const PROTECTED_ROUTES: readonly AppRoute[] = [
  'upload',
  'review',
  'result',
  'history',
  'feedback',
];

function routeFromLocation(): AppRoute {
  // Support clean pathname (/login, /history) as well as hash (#/login)
  const hashPart = window.location.hash.replace(/^#\/?/, '').trim();
  if (hashPart && (VALID_ROUTES as readonly string[]).includes(hashPart)) {
    return hashPart as AppRoute;
  }
  const pathPart = window.location.pathname.replace(/^\/+|\/+$/g, '').trim();
  if (!pathPart) return 'landing';
  if ((VALID_ROUTES as readonly string[]).includes(pathPart)) {
    return pathPart as AppRoute;
  }
  return 'landing';
}

function pushRouteUrl(target: AppRoute) {
  const nextPath = target === 'landing' ? '/' : `/${target}`;
  if (window.location.pathname !== nextPath || window.location.hash) {
    window.history.pushState({ route: target }, '', nextPath);
  }
}

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() =>
    loadSession()
  );
  const [route, setRoute] = useState<AppRoute>(() => routeFromLocation());
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>('signin');
  const [intendedRoute, setIntendedRoute] = useState<AppRoute | null>(null);

  const [serverMode, setServerMode] = useState<AnalysisMode>('mock');
  const [modality, setModality] = useState<Modality>('blood');
  const [reviewerMode, setReviewerMode] = useState(false);

  const [consent, setConsent] = useState<ConsentRecord | null>(() => {
    const s = loadSession();
    return s ? loadConsent(s.userId) : null;
  });
  const [reports, setReports] = useState<ReportRecord[]>(() => {
    const s = loadSession();
    return s ? loadReports(s.userId) : [];
  });
  const [feedbackEntries, setFeedbackEntries] = useState<FeedbackEntry[]>(() => {
    const s = loadSession();
    return s ? loadFeedback(s.userId) : [];
  });

  const [pendingReview, setPendingReview] =
    useState<PendingReviewSession | null>(null);
  const [pendingDocReview, setPendingDocReview] =
    useState<PendingDocumentReviewSession | null>(null);

  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState('');

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackReportId, setFeedbackReportId] = useState<string | undefined>(
    undefined
  );

  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);
  const [syncError, setSyncError] = useState('');
  const lastActivityRef = useRef<number>(Date.now());

  const loadRemoteUserData = useCallback(async (activeSession: UserSession) => {
    if (!isSupabaseConfigured || activeSession.isGuest) return;
    setSyncError('');
    const [consentRes, reportsRes, feedbackRes] = await Promise.all([
      fetchConsentFromSupabase(activeSession.userId),
      fetchReportsFromSupabase(activeSession.userId),
      fetchFeedbackFromSupabase(activeSession.userId),
    ]);

    const firstErr = consentRes.error || reportsRes.error || feedbackRes.error;
    if (firstErr) {
      setSyncError(firstErr);
      return;
    }

    if (consentRes.ok) {
      setConsent(consentRes.data ?? null);
      if (consentRes.data) {
        saveConsent(activeSession.userId, consentRes.data);
      } else {
        clearConsent(activeSession.userId);
      }
    }
    if (reportsRes.ok && reportsRes.data) {
      setReports(reportsRes.data);
      saveReports(activeSession.userId, reportsRes.data);
    }
    if (feedbackRes.ok && feedbackRes.data) {
      setFeedbackEntries(feedbackRes.data);
    }
  }, []);

  // Hydrate account-isolated records whenever the active userId changes
  const hydrateUserState = useCallback(
    (nextSession: UserSession | null) => {
      if (!nextSession) {
        setConsent(null);
        setReports([]);
        setFeedbackEntries([]);
        setPendingReview(null);
        setPendingDocReview(null);
        setActiveReportId(null);
        setExplainError('');
        setSyncError('');
        setShowTimeoutWarning(false);
        return;
      }
      setConsent(loadConsent(nextSession.userId));
      setReports(loadReports(nextSession.userId));
      setFeedbackEntries(loadFeedback(nextSession.userId));
      setPendingReview(null);
      setPendingDocReview(null);
      setActiveReportId(null);
      setExplainError('');
      setSyncError('');
      setShowTimeoutWarning(false);
      lastActivityRef.current = nextSession.lastActivityAt;
      if (!nextSession.isGuest && isSupabaseConfigured) {
        void loadRemoteUserData(nextSession);
      }
    },
    [loadRemoteUserData]
  );

  // Restore Supabase session and sync remote records on initial load
  useEffect(() => {
    let mounted = true;
    if (!isSupabaseConfigured) return;
    void restoreSupabaseSession().then((restored) => {
      if (!mounted) return;
      if (restored) {
        setSession(restored);
        hydrateUserState(restored);
      }
    });
    return () => {
      mounted = false;
    };
  }, [hydrateUserState]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mode?: AnalysisMode } | null) => {
        if (mounted && data?.mode === 'live') {
          setServerMode('live');
        }
      })
      .catch(() => {
        // Stay in mock mode if status endpoint unreachable
      });
    return () => {
      mounted = false;
    };
  }, []);

  const hasAnyPendingReview = Boolean(pendingReview || pendingDocReview);

  const performSignOut = useCallback(() => {
    clearSession();
    setSession(null);
    setReviewerMode(false);
    setIntendedRoute(null);
    hydrateUserState(null);
    pushRouteUrl('landing');
    setRoute('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [hydrateUserState]);

  // 30-minute inactivity timer with warning modal at 28 minutes
  useEffect(() => {
    if (!session) {
      setShowTimeoutWarning(false);
      return;
    }

    const recordActivity = () => {
      const now = Date.now();
      // Only update storage periodically to avoid thrashing on mousemove
      if (now - lastActivityRef.current > 30_000) {
        lastActivityRef.current = now;
        touchSessionActivity(session);
      } else {
        lastActivityRef.current = now;
      }
    };

    const events: (keyof WindowEventMap)[] = [
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    events.forEach((evt) =>
      window.addEventListener(evt, recordActivity, { passive: true })
    );

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        performSignOut();
      } else if (elapsed >= INACTIVITY_WARNING_MS) {
        setShowTimeoutWarning(true);
      }
    }, 15_000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      window.clearInterval(interval);
    };
  }, [session, performSignOut]);

  const navigate = useCallback(
    (target: AppRoute) => {
      // Auth guard: protected routes require an active session (account or guest)
      if ((PROTECTED_ROUTES as readonly string[]).includes(target) && !session) {
        setIntendedRoute(target);
        setAuthInitialMode('signin');
        pushRouteUrl('login');
        setRoute('login');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (target === 'upload' && !consent) {
        pushRouteUrl('consent');
        setRoute('consent');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (target === 'review' && !hasAnyPendingReview) {
        const fallback: AppRoute = consent ? 'upload' : 'consent';
        pushRouteUrl(fallback);
        setRoute(fallback);
        return;
      }
      if (target === 'result' && !activeReportId) {
        pushRouteUrl('history');
        setRoute('history');
        return;
      }

      if (target === 'reviewer') {
        setReviewerMode(true);
      } else if (reviewerMode && target !== 'result') {
        setReviewerMode(false);
      }

      pushRouteUrl(target);
      setRoute(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [session, consent, hasAnyPendingReview, activeReportId, reviewerMode]
  );

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const next = routeFromLocation();
      if ((PROTECTED_ROUTES as readonly string[]).includes(next) && !session) {
        setIntendedRoute(next);
        pushRouteUrl('login');
        setRoute('login');
        return;
      }
      setRoute(next);
      setReviewerMode(next === 'reviewer');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [session]);

  // Enforce guards on initial load or when auth/consent changes
  useEffect(() => {
    if ((PROTECTED_ROUTES as readonly string[]).includes(route) && !session) {
      setIntendedRoute(route);
      pushRouteUrl('login');
      setRoute('login');
      return;
    }
    if (route === 'upload' && session && !consent) {
      pushRouteUrl('consent');
      setRoute('consent');
      return;
    }
    if (route === 'review' && session && !hasAnyPendingReview) {
      const fallback: AppRoute = consent ? 'upload' : 'consent';
      pushRouteUrl(fallback);
      setRoute(fallback);
      return;
    }
    if (route === 'result' && session && !activeReportId) {
      pushRouteUrl('history');
      setRoute('history');
    }
  }, [route, session, consent, hasAnyPendingReview, activeReportId]);

  const openLogin = (mode: AuthMode = 'signin') => {
    setAuthInitialMode(mode);
    pushRouteUrl('login');
    setRoute('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignedIn = (nextSession: UserSession, isNewAccount: boolean) => {
    setSession(nextSession);
    hydrateUserState(nextSession);
    const nextConsent = loadConsent(nextSession.userId);

    // Requirement: on Create Account success, ALWAYS go to consent screen before first upload
    if (isNewAccount || !nextConsent) {
      setIntendedRoute(null);
      pushRouteUrl('consent');
      setRoute('consent');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const destination =
      intendedRoute && intendedRoute !== 'login' ? intendedRoute : 'history';
    setIntendedRoute(null);
    pushRouteUrl(destination);
    setRoute(destination);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContinueAsGuest = () => {
    const guestSession = createGuestSession();
    setSession(guestSession);
    hydrateUserState(guestSession);
    setIntendedRoute(null);
    pushRouteUrl('consent');
    setRoute('consent');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectModality = (chosen: Modality) => {
    setModality(chosen);
    if (!session) {
      setIntendedRoute('upload');
      openLogin('signin');
      return;
    }
    if (!consent) {
      navigate('consent');
    } else {
      navigate('upload');
    }
  };

  const handleConsentAccepted = (record: ConsentRecord) => {
    if (!session) {
      openLogin('signin');
      return;
    }
    setConsent(record);
    saveConsent(session.userId, record);
    if (isSupabaseConfigured && !session.isGuest) {
      void saveConsentToSupabase(session.userId, record).then((res) => {
        if (!res.ok && res.error) setSyncError(res.error);
      });
    }
    pushRouteUrl('upload');
    setRoute('upload');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConsentRevoked = () => {
    if (!session) return;
    clearConsent(session.userId);
    setConsent(null);
    if (isSupabaseConfigured && !session.isGuest) {
      void deleteConsentFromSupabase(session.userId).then((res) => {
        if (!res.ok && res.error) setSyncError(res.error);
      });
    }
  };

  const handleToggleReviewer = () => {
    if (reviewerMode || route === 'reviewer') {
      setReviewerMode(false);
      navigate('landing');
    } else {
      setReviewerMode(true);
      pushRouteUrl('reviewer');
      setRoute('reviewer');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBloodExtracted = (
    extraction: ExtractionResult,
    fileMeta: SavedFileMeta,
    mode: AnalysisMode
  ) => {
    const items: ExtractedItem[] = extraction.items.map((item, idx) => ({
      ...item,
      id: `item_${Date.now()}_${idx}`,
      confirmed: !itemRequiresConfirmation({
        ...item,
        id: `tmp_${idx}`,
      }),
    }));

    setExplainError('');
    setPendingDocReview(null);
    setPendingReview({
      fileMeta,
      mode,
      extraction,
      items,
    });
    pushRouteUrl('review');
    setRoute('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDocumentExtracted = (
    docModality: 'xray' | 'ecg',
    extraction: DocumentExtractionResult,
    fileMeta: SavedFileMeta,
    qualityChecks: QualityCheckResult[],
    mode: AnalysisMode
  ) => {
    const measurements: PrintedMeasurement[] =
      extraction.printed_measurements.map((m, idx) => ({
        ...m,
        id: `meas_${Date.now()}_${idx}`,
        confirmed: !measurementRequiresConfirmation({ ...m, id: `mt_${idx}` }),
      }));

    const sections: ReportTextSection[] = extraction.report_text_sections.map(
      (s, idx) => ({
        ...s,
        id: `sec_${Date.now()}_${idx}`,
        confirmed: true,
      })
    );

    setExplainError('');
    setPendingReview(null);
    setPendingDocReview({
      modality: docModality,
      fileMeta,
      qualityChecks,
      mode,
      extraction,
      measurements,
      sections,
    });
    pushRouteUrl('review');
    setRoute('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateReviewItems = (items: ExtractedItem[]) => {
    setPendingReview((prev) => (prev ? { ...prev, items } : null));
  };

  const handleUpdateMeasurements = (measurements: PrintedMeasurement[]) => {
    setPendingDocReview((prev) => (prev ? { ...prev, measurements } : null));
  };

  const handleUpdateSections = (sections: ReportTextSection[]) => {
    setPendingDocReview((prev) => (prev ? { ...prev, sections } : null));
  };

  const handleConfirmAndExplain = async () => {
    if (!pendingReview || !session) return;
    setExplaining(true);
    setExplainError('');

    try {
      const confirmedPayload = pendingReview.items.map((item) => ({
        test_name: item.test_name,
        value: item.value,
        unit: item.unit,
        reference_range: item.reference_range,
        page: item.page,
        confidence: item.confidence,
      }));

      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmedItems: confirmedPayload,
          forceMock: pendingReview.mode === 'mock',
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        mode?: AnalysisMode;
        data?: ExplanationResult;
        error?: string;
      } | null;

      if (!response.ok || !payload?.data) {
        throw new Error(
          payload?.error ||
            'Could not generate plain-language explanations. Please try again.'
        );
      }

      const reviewFlags = deriveReviewFlags(
        pendingReview.items,
        pendingReview.extraction.unreadable_sections
      );

      const newReport: BloodReportRecord = {
        id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        modality: 'blood',
        createdAt: new Date().toISOString(),
        mode: payload.mode === 'live' ? 'live' : 'mock',
        status: 'explained',
        documentMeta: {
          document_type: pendingReview.extraction.document_type,
          report_date: pendingReview.extraction.report_date,
          lab_name: pendingReview.extraction.lab_name,
          patient_name: pendingReview.extraction.patient_name ?? null,
        },
        fileMeta: pendingReview.fileMeta,
        items: pendingReview.items,
        unreadable_sections: pendingReview.extraction.unreadable_sections,
        explanation: payload.data,
        reviewFlags,
        needsClinicianReview: reviewFlags.length > 0,
        reviewedByClinician: false,
      };

      const nextReports = [newReport, ...reports];
      setReports(nextReports);
      saveReports(session.userId, nextReports);
      if (isSupabaseConfigured && !session.isGuest) {
        void saveReportToSupabase(session.userId, newReport).then((res) => {
          if (!res.ok && res.error) setSyncError(res.error);
        });
      }
      setActiveReportId(newReport.id);
      setPendingReview(null);
      pushRouteUrl('result');
      setRoute('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setExplainError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while generating explanations.'
      );
    } finally {
      setExplaining(false);
    }
  };

  const handleConfirmDocumentAndExplain = async () => {
    if (!pendingDocReview || !session) return;
    setExplaining(true);
    setExplainError('');

    try {
      const response = await fetch('/api/explain-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modality: pendingDocReview.modality,
          confirmedMeasurements: pendingDocReview.measurements.map((m) => ({
            name: m.name,
            value: m.value,
            unit: m.unit,
            reference_range: m.reference_range,
            confidence: m.confidence,
          })),
          confirmedSections: pendingDocReview.sections.map((s) => ({
            heading: s.heading,
            text: s.text,
          })),
          forceMock: pendingDocReview.mode === 'mock',
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        mode?: AnalysisMode;
        data?: DocumentExplanationResult;
        error?: string;
      } | null;

      if (!response.ok || !payload?.data) {
        throw new Error(
          payload?.error ||
            'Could not explain the printed text from this document. Please try again.'
        );
      }

      const reviewFlags = deriveDocumentReviewFlags(
        pendingDocReview.measurements,
        pendingDocReview.sections,
        pendingDocReview.extraction.unreadable_sections
      );

      const hasFailedQualityCheck = pendingDocReview.qualityChecks.some(
        (c) => !c.passed
      );

      const record: ImagingReportRecord = {
        id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        modality: pendingDocReview.modality,
        createdAt: new Date().toISOString(),
        mode: payload.mode === 'live' ? 'live' : 'mock',
        status: 'text_explained',
        metadata: {
          date: pendingDocReview.extraction.report_date || '',
          facilityName: pendingDocReview.extraction.facility || '',
          deviceName: pendingDocReview.extraction.device_name || undefined,
        },
        documentMeta: {
          doc_type: pendingDocReview.extraction.doc_type,
          report_date: pendingDocReview.extraction.report_date,
          facility: pendingDocReview.extraction.facility,
          device_name: pendingDocReview.extraction.device_name ?? null,
          patient_name: pendingDocReview.extraction.patient_name ?? null,
          patient_id: pendingDocReview.extraction.patient_id ?? null,
        },
        fileMeta: pendingDocReview.fileMeta,
        qualityChecks: pendingDocReview.qualityChecks,
        printed_measurements: pendingDocReview.measurements,
        report_text_sections: pendingDocReview.sections,
        unreadable_sections: pendingDocReview.extraction.unreadable_sections,
        explanation: payload.data,
        reviewFlags,
        needsClinicianReview: reviewFlags.length > 0 || hasFailedQualityCheck,
        reviewedByClinician: false,
      };

      const nextReports = [record, ...reports];
      setReports(nextReports);
      saveReports(session.userId, nextReports);
      if (isSupabaseConfigured && !session.isGuest) {
        void saveReportToSupabase(session.userId, record).then((res) => {
          if (!res.ok && res.error) setSyncError(res.error);
        });
      }
      setActiveReportId(record.id);
      setPendingDocReview(null);
      pushRouteUrl('result');
      setRoute('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setExplainError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while explaining printed text.'
      );
    } finally {
      setExplaining(false);
    }
  };

  const handleDeleteReport = (id: string) => {
    if (!session) return;
    const updated = deleteReportFromStorage(session.userId, id);
    setReports(updated);
    if (isSupabaseConfigured && !session.isGuest) {
      void deleteReportFromSupabase(session.userId, id).then((res) => {
        if (!res.ok && res.error) setSyncError(res.error);
      });
    }
    if (activeReportId === id) {
      setActiveReportId(null);
      pushRouteUrl('history');
      setRoute('history');
    }
  };

  const handleDeleteAccount = async () => {
    if (!session) return;
    const targetUserId = session.userId;
    const targetEmail = session.email;
    const wasGuest = session.isGuest;
    if (isSupabaseConfigured && !wasGuest) {
      const res = await deleteAllUserDataFromSupabase(targetUserId);
      if (!res.ok && res.error) {
        setSyncError(res.error);
        return;
      }
    }
    clearAllUserData(targetUserId);
    removeAccountRecord(targetUserId, targetEmail);
    setSession(null);
    hydrateUserState(null);
    setReviewerMode(false);
    pushRouteUrl('landing');
    setRoute('landing');
  };

  const handleMarkReviewed = (id: string) => {
    if (!session) return;
    const reviewedAt = new Date().toISOString();
    const updated = reports.map((r) =>
      r.id === id
        ? {
            ...r,
            reviewedByClinician: true,
            reviewedAt,
          }
        : r
    );
    setReports(updated);
    saveReports(session.userId, updated);
    if (isSupabaseConfigured && !session.isGuest) {
      void updateReportReviewInSupabase(session.userId, id, reviewedAt).then(
        (res) => {
          if (!res.ok && res.error) setSyncError(res.error);
        }
      );
    }
  };

  const handleViewReport = (report: ReportRecord) => {
    setActiveReportId(report.id);
    pushRouteUrl('result');
    setRoute('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenFeedback = (reportId?: string) => {
    if (!session) {
      setIntendedRoute('feedback');
      openLogin('signin');
      return;
    }
    setFeedbackReportId(reportId);
    setFeedbackOpen(true);
  };

  const handleSubmitFeedback = (
    category: FeedbackCategory,
    message: string,
    reportId?: string
  ) => {
    if (!session) return;
    const entry: FeedbackEntry = {
      id: `fb_${Date.now()}`,
      reportId,
      category,
      message,
      createdAt: new Date().toISOString(),
    };
    const next = saveFeedbackEntry(session.userId, entry);
    setFeedbackEntries(next);
    if (isSupabaseConfigured && !session.isGuest) {
      void saveFeedbackToSupabase(session.userId, entry).then((res) => {
        if (!res.ok && res.error) setSyncError(res.error);
      });
    }
  };

  const handleContinueSession = () => {
    if (!session) return;
    const refreshed = touchSessionActivity(session);
    lastActivityRef.current = refreshed.lastActivityAt;
    setSession(refreshed);
    setShowTimeoutWarning(false);
  };

  const activeReport =
    reports.find((r) => r.id === activeReportId) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {route !== 'login' && (
        <Header
          route={route}
          session={session}
          reviewerMode={reviewerMode}
          onNavigate={navigate}
          onToggleReviewer={handleToggleReviewer}
          onSignOut={performSignOut}
          onOpenLogin={() => openLogin('signin')}
        />
      )}

      {/* Guest Mode Banner */}
      {session?.isGuest && route !== 'login' && (
        <div
          role="note"
          className="no-print bg-amber-soft border-b border-amber/25 px-4 py-2.5"
        >
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-ink">
            <div className="flex items-start sm:items-center gap-2">
              <Info
                className="w-4 h-4 text-amber shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <span>{GUEST_BANNER_COPY}</span>
            </div>
            <button
              type="button"
              onClick={() => openLogin('signup')}
              className="text-teal font-medium underline underline-offset-4 hover:text-teal-hover self-start sm:self-center whitespace-nowrap cursor-pointer"
            >
              Create an account to keep your reports
            </button>
          </div>
        </div>
      )}

      {/* Supabase sync warning (only shown if a remote write/read fails) */}
      {syncError && route !== 'login' && (
        <div
          role="alert"
          className="no-print bg-crimson-soft border-b border-crimson/25 px-4 py-2.5"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm text-crimson">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => setSyncError('')}
              className="underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {route === 'login' && (
          <LoginScreen
            initialMode={authInitialMode}
            isMockMode={serverMode === 'mock'}
            onSignedIn={handleSignedIn}
            onContinueAsGuest={handleContinueAsGuest}
            onBackHome={() => navigate('landing')}
          />
        )}

        {route === 'landing' && (
          <LandingScreen
            reportCount={reports.length}
            onSelectModality={handleSelectModality}
            onViewHistory={() => navigate('history')}
          />
        )}

        {route === 'consent' && (
          <ConsentScreen
            existingConsent={consent}
            onAccept={handleConsentAccepted}
            onRevoke={handleConsentRevoked}
            onBack={() => navigate('landing')}
          />
        )}

        {route === 'upload' && session && consent && (
          <UploadScreen
            initialModality={modality}
            serverMode={serverMode}
            onModalityChange={setModality}
            onBloodExtracted={handleBloodExtracted}
            onDocumentExtracted={handleDocumentExtracted}
          />
        )}

        {route === 'review' && session && pendingReview && (
          <ReviewScreen
            session={pendingReview}
            onUpdateItems={handleUpdateReviewItems}
            onConfirmAndExplain={handleConfirmAndExplain}
            onBackToUpload={() => navigate('upload')}
            explaining={explaining}
            explainError={explainError}
            mode={pendingReview.mode}
          />
        )}

        {route === 'review' &&
          session &&
          !pendingReview &&
          pendingDocReview && (
            <DocumentReviewScreen
              session={pendingDocReview}
              onUpdateMeasurements={handleUpdateMeasurements}
              onUpdateSections={handleUpdateSections}
              onConfirmAndExplain={handleConfirmDocumentAndExplain}
              onBackToUpload={() => navigate('upload')}
              explaining={explaining}
              explainError={explainError}
            />
          )}

        {route === 'result' &&
          session &&
          activeReport &&
          (activeReport.modality === 'blood' ? (
            <ResultScreen
              report={activeReport}
              onDelete={handleDeleteReport}
              onOpenFeedback={handleOpenFeedback}
              onBackToHistory={() => navigate('history')}
            />
          ) : (
            <ImagingResultView
              report={activeReport}
              onDelete={handleDeleteReport}
              onOpenFeedback={handleOpenFeedback}
              onBackToHistory={() => navigate('history')}
            />
          ))}

        {route === 'history' && session && (
          <HistoryScreen
            session={session}
            reports={reports}
            onViewReport={handleViewReport}
            onDeleteReport={handleDeleteReport}
            onStartReport={() => handleSelectModality('blood')}
            onDeleteAccount={handleDeleteAccount}
          />
        )}

        {route === 'feedback' && session && (
          <FeedbackScreen
            onSubmit={(category, message) =>
              handleSubmitFeedback(category, message)
            }
            onBackHome={() => navigate('landing')}
          />
        )}

        {route === 'reviewer' && (
          <ReviewerQueueScreen
            reports={reports}
            feedbackEntries={feedbackEntries}
            onMarkReviewed={handleMarkReviewed}
            onViewReport={handleViewReport}
          />
        )}
      </main>

      {route !== 'login' && (
        <Footer
          mode={serverMode}
          onNavigate={navigate}
          onOpenFeedback={() => handleOpenFeedback(activeReport?.id)}
        />
      )}

      <FeedbackModal
        open={feedbackOpen}
        reportId={feedbackReportId}
        onClose={() => setFeedbackOpen(false)}
        onSubmit={handleSubmitFeedback}
      />

      <SessionTimeoutModal
        open={showTimeoutWarning}
        onContinue={handleContinueSession}
        onSignOut={performSignOut}
      />
    </div>
  );
}
