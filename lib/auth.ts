// Login / session for KIDDY WINC POS.
// SHARED LOGIN — one store account for both phones. Give this username
// and password to the person on the second phone; they log in with the
// same account and see the same products, bills and stock, because the
// DATA lives in the shared Supabase database (lib/store.ts), not on a
// phone. Only the login *session* (am I logged in on this phone?) and
// the password itself are stored in each phone's localStorage.
// Default login: username `admin`, password `kiddy123`.
// Change the password from the sidebar ("Change password") — the new
// password is saved on THAT phone's localStorage only, so change it on
// the main phone and tell the second phone the new password. (If you
// need the password change itself to sync, move credentials to Supabase
// Auth — see README "Shared database".)
// If the password is forgotten, clear the credentials key in the
// browser console: localStorage.removeItem('kiddy-winc-credentials-v1')
// and reload — the default login is restored.

export const AUTH_KEY = 'kiddy-winc-auth-v1';
export const CRED_KEY = 'kiddy-winc-credentials-v1';

export const DEFAULT_USERNAME = 'admin';
export const DEFAULT_PASSWORD = 'kiddy123';

export interface Credentials {
  username: string;
  password: string;
}

export function getCredentials(): Credentials {
  if (typeof window === 'undefined') return { username: DEFAULT_USERNAME, password: DEFAULT_PASSWORD };
  try {
    const raw = localStorage.getItem(CRED_KEY);
    if (!raw) return { username: DEFAULT_USERNAME, password: DEFAULT_PASSWORD };
    const parsed = JSON.parse(raw) as Credentials;
    if (!parsed.username || !parsed.password) return { username: DEFAULT_USERNAME, password: DEFAULT_PASSWORD };
    return parsed;
  } catch {
    return { username: DEFAULT_USERNAME, password: DEFAULT_PASSWORD };
  }
}

export function saveCredentials(creds: Credentials): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CRED_KEY, JSON.stringify(creds));
}

export function checkLogin(username: string, password: string): boolean {
  const creds = getCredentials();
  return username.trim() === creds.username && password === creds.password;
}

export function isLoggedIn(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(AUTH_KEY) === '1';
}

export function login(): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTH_KEY, '1');
}

export function logout(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(AUTH_KEY);
}

/** Returns an error message, or '' on success. */
export function changePassword(current: string, next: string, confirm: string): string {
  const creds = getCredentials();
  if (current !== creds.password) return 'Current password is wrong.';
  if (next.length < 4) return 'New password must be at least 4 characters.';
  if (next !== confirm) return 'New passwords do not match.';
  saveCredentials({ username: creds.username, password: next });
  return '';
}
