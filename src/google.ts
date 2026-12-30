/** Google's own permission window. Returns a key that lasts about an hour. Nothing about the person is stored by this project. */
export const DRIVE = 'https://www.googleapis.com/auth/drive.file';
export const CALENDAR = 'https://www.googleapis.com/auth/calendar.app.created';
/** Look only, asked for when someone connects their calendars and never at sign-in. */
export const LOOK = ['https://www.googleapis.com/auth/calendar.calendarlist.readonly', 'https://www.googleapis.com/auth/calendar.events.readonly'];
export const CLIENT = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

interface Answer { access_token?: string; expires_in?: number | string; error?: string }
interface Oauth { initTokenClient(o: object): { requestAccessToken(o?: object): void }; hasGrantedAllScopes(a: Answer, ...s: string[]): boolean }
const oauth = () => (window as { google?: { accounts?: { oauth2?: Oauth } } }).google?.accounts?.oauth2;

let loading: Promise<void> | null = null;
/** Load early: the window opens only if it is asked for straight from a tap. */
export const loadGoogle = () => (loading ??= new Promise((ok, no) => {
  const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true });
  s.onload = () => ok();
  s.onerror = () => { loading = null; s.remove(); no(new Error('Google sign-in could not load. Check your connection.')); };
  document.head.append(s);
}));

export interface Access { token: string; until: number }
/** choose shows the account list. Otherwise hint names the account to use. */
export function askGoogle(scopes: string[], { choose, hint }: { choose?: boolean; hint?: string } = {}): Promise<Access> {
  const g = oauth();
  if (!g || !CLIENT) { void loadGoogle().catch(() => {}); return Promise.reject(new Error('Google sign-in is still loading. Try again in a moment.')); }
  return new Promise((ok, no) => {
    g.initTokenClient({
      client_id: CLIENT, scope: scopes.join(' '), hint,
      callback: (a: Answer) => {
        if (!a.access_token) return no(new Error(a.error ?? 'Google gave no access'));
        if (!g.hasGrantedAllScopes(a, ...scopes.filter((s) => s.startsWith('https')))) return no(new Error(scopes.includes(DRIVE) ? 'Tick the box in Google’s window so the app can save its own files.' : 'Tick every box in Google’s window to connect your calendar.'));
        ok({ token: a.access_token, until: Date.now() + (Number(a.expires_in ?? 3600) - 120) * 1000 });
      },
      error_callback: (e: { type?: string }) => no(new Error(e.type === 'popup_failed_to_open' ? 'Your browser blocked Google’s window. Allow pop-ups for this site.' : 'Google’s window was closed.')),
    }).requestAccessToken({ prompt: choose ? 'select_account' : '' });
  });
}

export interface Account { sub: string; email: string; name: string }
export async function whoIs(token: string): Promise<Account> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Google did not say which account this is.');
  const p = await res.json();
  return { sub: p.sub, email: p.email ?? '', name: p.name ?? p.email ?? 'You' };
}
