// PROTOTYPE ONLY. Production must use server-side authentication (for example Supabase Auth or a FastAPI auth service) with hashed passwords, MFA for privileged accounts, and secure sessions. Never store passwords in localStorage.

import { getSupabaseClient, isSupabaseConfigured } from './supabase.ts';
import type { UserSession } from './types.ts';

export const SESSION_STORAGE_KEY = 'mra:session';
export const ACCOUNTS_STORAGE_KEY = 'mra:accounts';

export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const INACTIVITY_WARNING_MS = 28 * 60 * 1000; // Show warning 2 minutes prior

export const GENERIC_LOGIN_ERROR = 'Email or password is incorrect.';
export const FORGOT_PASSWORD_MESSAGE =
  'Password reset will be available in the production version.';
export const GUEST_BANNER_COPY =
  'Guest reports are stored on this device only and may be lost if you clear your browser data.';

export { isSupabaseConfigured };

interface StoredAccountEntry {
  userId: string;
  email: string;
  createdAt: string;
}

// In-memory verifier map only (used in local demo mode) — NEVER persisted to storage.
const sessionVerifiers = new Map<string, { salt: string; digest: string }>();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

async function computeMemoryDigest(
  password: string,
  salt: string
): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`${salt}:${password}`);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let acc = 0;
  const input = `${salt}:${password}`;
  for (let i = 0; i < input.length; i++) {
    acc = (acc * 31 + input.charCodeAt(i)) >>> 0;
  }
  return acc.toString(16);
}

function loadAccounts(): StoredAccountEntry[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredAccountEntry[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(entries: StoredAccountEntry[]): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserSession>;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.startedAt !== 'string'
    ) {
      return null;
    }

    const lastActivity =
      typeof parsed.lastActivityAt === 'number'
        ? parsed.lastActivityAt
        : Date.parse(parsed.startedAt);

    if (Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    return {
      userId: parsed.userId,
      email: parsed.email,
      isGuest: Boolean(parsed.isGuest),
      startedAt: parsed.startedAt,
      lastActivityAt: lastActivity,
    };
  } catch {
    return null;
  }
}

export function saveSession(session: UserSession): void {
  // Store strictly userId, email, isGuest, startedAt, and lastActivityAt — never passwords or secrets.
  const safeSession: UserSession = {
    userId: session.userId,
    email: session.email,
    isGuest: session.isGuest,
    startedAt: session.startedAt,
    lastActivityAt: session.lastActivityAt,
  };
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeSession));
  } catch {
    // Ignore storage quota errors
  }
}

export function touchSessionActivity(session: UserSession): UserSession {
  const updated: UserSession = {
    ...session,
    lastActivityAt: Date.now(),
  };
  saveSession(updated);
  return updated;
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  const supabase = getSupabaseClient();
  if (supabase) {
    void supabase.auth.signOut();
  }
}

export async function restoreSupabaseSession(): Promise<UserSession | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return loadSession();

  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) {
    const local = loadSession();
    return local?.isGuest ? local : null;
  }

  const now = Date.now();
  const session: UserSession = {
    userId: user.id,
    email: user.email || 'Account user',
    isGuest: false,
    startedAt: new Date(now).toISOString(),
    lastActivityAt: now,
  };
  saveSession(session);
  return session;
}

export async function signInDemo(
  emailRaw: string,
  password: string
): Promise<{ ok: true; session: UserSession } | { ok: false; error: string }> {
  const email = normalizeEmail(emailRaw);
  if (!isValidEmail(email) || password.length < 8) {
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) {
      // Never disclose whether the email is registered
      return { ok: false, error: GENERIC_LOGIN_ERROR };
    }
    const now = Date.now();
    const session: UserSession = {
      userId: data.user.id,
      email: data.user.email || email,
      isGuest: false,
      startedAt: new Date(now).toISOString(),
      lastActivityAt: now,
    };
    saveSession(session);
    return { ok: true, session };
  }

  // Fallback local demo mode when Supabase env vars are not configured
  const existingVerifier = sessionVerifiers.get(email);
  if (existingVerifier) {
    const attempt = await computeMemoryDigest(password, existingVerifier.salt);
    if (attempt !== existingVerifier.digest) {
      return { ok: false, error: GENERIC_LOGIN_ERROR };
    }
  }

  const accounts = loadAccounts();
  let account = accounts.find((a) => normalizeEmail(a.email) === email);

  if (!account) {
    account = {
      userId: generateId('usr'),
      email,
      createdAt: new Date().toISOString(),
    };
    saveAccounts([...accounts, account]);
  }

  if (!existingVerifier) {
    const salt = generateId('s');
    const digest = await computeMemoryDigest(password, salt);
    sessionVerifiers.set(email, { salt, digest });
  }

  const now = Date.now();
  const session: UserSession = {
    userId: account.userId,
    email: account.email,
    isGuest: false,
    startedAt: new Date(now).toISOString(),
    lastActivityAt: now,
  };

  saveSession(session);
  return { ok: true, session };
}

export async function createAccountDemo(
  emailRaw: string,
  password: string,
  confirmPassword: string,
  agreedToPrivacy: boolean
): Promise<
  | { ok: true; session: UserSession }
  | { ok: false; error: string; pendingVerification?: boolean }
> {
  const email = normalizeEmail(emailRaw);
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 8) {
    return {
      ok: false,
      error: 'Password must be at least 8 characters long.',
    };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' };
  }
  if (!agreedToPrivacy) {
    return {
      ok: false,
      error: 'Please agree to the privacy notice to create an account.',
    };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) {
      return { ok: false, error: error.message || 'Could not create account.' };
    }
    if (!data.session || !data.user) {
      return {
        ok: false,
        pendingVerification: true,
        error:
          'Account created! Please check your email inbox to verify your address, then sign in.',
      };
    }
    const now = Date.now();
    const session: UserSession = {
      userId: data.user.id,
      email: data.user.email || email,
      isGuest: false,
      startedAt: new Date(now).toISOString(),
      lastActivityAt: now,
    };
    saveSession(session);
    return { ok: true, session };
  }

  // Fallback local demo mode when Supabase env vars are not configured
  const accounts = loadAccounts();
  let account = accounts.find((a) => normalizeEmail(a.email) === email);
  if (!account) {
    account = {
      userId: generateId('usr'),
      email,
      createdAt: new Date().toISOString(),
    };
    saveAccounts([...accounts, account]);
  }

  const salt = generateId('s');
  const digest = await computeMemoryDigest(password, salt);
  sessionVerifiers.set(email, { salt, digest });

  const now = Date.now();
  const session: UserSession = {
    userId: account.userId,
    email: account.email,
    isGuest: false,
    startedAt: new Date(now).toISOString(),
    lastActivityAt: now,
  };

  saveSession(session);
  return { ok: true, session };
}

export function createGuestSession(): UserSession {
  const now = Date.now();
  const session: UserSession = {
    userId: generateId('guest'),
    email: 'Guest session',
    isGuest: true,
    startedAt: new Date(now).toISOString(),
    lastActivityAt: now,
  };
  saveSession(session);
  return session;
}

export function removeAccountRecord(userId: string, email: string): void {
  const normalized = normalizeEmail(email);
  sessionVerifiers.delete(normalized);
  const filtered = loadAccounts().filter((a) => a.userId !== userId);
  saveAccounts(filtered);
  clearSession();
}
