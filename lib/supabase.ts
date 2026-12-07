// Shared database for KIDDY WINC POS — Supabase (Postgres).
// Two phones share ONE database, so a bill made on Phone 1 and stock
// used on Phone 2 are the same data.
//
// Setup (see README "Shared database — two phones"):
//   1. Create a free project at https://supabase.com
//   2. Run supabase/schema.sql in the Supabase SQL Editor
//   3. Create .env.local with:
//        NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
//        NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
//      (and add the same two variables in Vercel when deploying)
//      Use the BARE Project URL only — https://<ref>.supabase.co —
//      do NOT paste the "RESTful endpoint" (…/rest/v1) and do NOT paste
//      the dashboard address (supabase.com/dashboard/…). The Supabase
//      client adds /rest/v1 itself, so a URL that already ends in
//      /rest/v1 makes every call fail with PostgREST PGRST125:
//      "Invalid path specified in request URL". See normalizeSupabaseUrl
//      below: the app now strips a stray /rest/v1 so that mistake
//      cannot silently break the POS again, but fix .env.local anyway.
// If those two variables are NOT set, the app falls back to localStorage
// on that device only — it still works for testing, but phones will NOT
// share data. The Dashboard shows which mode you are in.
//
// Note on security: the anon key is meant to be public in a web app.
// This POS uses the shared store login (admin / kiddy123, changeable in
// the sidebar) as the gate — the same login both phones use. The tables
// have Row Level Security enabled with policies that allow the anon role
// to read/write (see schema.sql), because Supabase Auth is not set up
// in this project. Anyone who has your Vercel link AND your store login
// can use the POS — keep the store password private and change it from
// the default. For stricter control, enable Supabase Auth and tighten
// the RLS policies in schema.sql.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/** True when the app is in shared mode — data lives in Supabase and is
 *  the same on every phone. False = localStorage fallback, this device only. */
export function isSharedMode(): boolean {
  return isSupabaseConfigured();
}

/**
 * Normalise the Supabase URL from .env.local.
 *
 * Root cause of the Delete Bill error "Invalid path specified in
 * request URL" (PostgREST PGRST125): the user had pasted the Supabase
 * "RESTful endpoint" — https://<ref>.supabase.co/rest/v1/ — instead
 * of the bare Project URL. supabase-js appends /rest/v1 itself, so the
 * request went to …/rest/v1/rest/v1/bill_items and PostgREST rejected
 * it. The same wrong URL also broke every other Supabase call, but
 * loadStoreAsync() silently fell back to local seed data, so the
 * Dashboard still said "Shared database (Supabase)" and showed the
 * seed totals (₹2,047, 2 bills) — Delete was simply the first action
 * that surfaced the error instead of swallowing it.
 *
 * This strips a trailing /rest/v1 (and /auth/v1, /storage/v1, …) and
 * any trailing slashes, so a pasted endpoint URL still works. The
 * publishable key (sb_publishable_…) is supported by the installed
 * @supabase/supabase-js 2.120.0 — the key format was NOT the problem.
 */
export function normalizeSupabaseUrl(raw: string): string {
  let url = (raw ?? '').trim();
  url = url.replace(/\/+$/, '');
  url = url.replace(/\/(rest|auth|storage|realtime|functions)\/v1$/, '');
  url = url.replace(/\/+$/, '');
  return url;
}

/** Returns a plain-English problem with the configured URL, or null
 *  when it looks like a bare https://<ref>.supabase.co URL. Used by
 *  delete errors so the screen can tell "URL is wrong" apart from
 *  "schema.sql Part 3 was not run". */
export function supabaseUrlProblem(): string | null {
  const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
  if (!raw) return null;
  if (/supabase\.com\/dashboard/i.test(raw)) {
    return 'the Supabase URL in .env.local is the dashboard address (supabase.com/dashboard/…). It must be the Project URL: https://<your-project-ref>.supabase.co';
  }
  if (/\/(rest|auth|storage|realtime|functions)\/v1\/?$/i.test(raw)) {
    return 'the Supabase URL in .env.local ends in /rest/v1 (or /auth/v1). It must be just the Project URL: https://<your-project-ref>.supabase.co — without /rest/v1';
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(normalizeSupabaseUrl(raw))) {
    return 'the Supabase URL in .env.local does not look like https://<your-project-ref>.supabase.co — check it in Supabase → Project Settings → API → Project URL';
  }
  return null;
}

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL as string);
    const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string).trim();
    if (typeof window !== 'undefined') {
      const problem = supabaseUrlProblem();
      if (problem) {
        // The client is still created with the normalised URL, so the
        // app keeps working — but log the fix so the user corrects .env.local.
        console.warn('Supabase URL looks wrong in .env.local:', problem);
      }
    }
    client = createClient(url, key);
  }
  return client;
}
