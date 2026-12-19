import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const rawPublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
)?.trim();

function isValidSupabaseUrl(url: string | undefined): url is string {
  if (!url) return false;
  if (url.includes('YOUR_PROJECT_REF')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

function isValidPublishableKey(key: string | undefined): key is string {
  if (!key) return false;
  if (key.includes('YOUR_KEY')) return false;
  return key.length >= 16;
}

export const isSupabaseConfigured =
  isValidSupabaseUrl(rawUrl) && isValidPublishableKey(rawPublishableKey);

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !rawUrl || !rawPublishableKey) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(rawUrl, rawPublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}
