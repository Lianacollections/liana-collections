import type { SupabaseClient } from '@supabase/supabase-js';
import { DEMO } from './config';

/**
 * The live database. Only created when the site is not in demo mode (VITE_DEMO=false).
 * The URL and publishable key are safe in the browser: what each visitor may read or write
 * is decided by row level security and the functions in supabase/setup.sql.
 *
 * The library is loaded in its own file, after the page has started drawing, so shoppers on
 * mobile data see the shop (from the last visit's copy) without waiting for it.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let client: Promise<SupabaseClient> | null = null;

export function getSupabase(): Promise<SupabaseClient> {
  if (DEMO || !url || !key) return Promise.reject(new Error('The shop is not connected to its database.'));
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }),
  );
  return client;
}

/** Turns a database error into words for a toast. */
export function problem(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/Failed to fetch|NetworkError|network|Load failed/i.test(m)) return 'No connection. Check the internet and try again.';
  return m.replace(/^.*?exception:\s*/i, '');
}
