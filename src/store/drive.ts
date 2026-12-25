import { deleteApp, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, inMemoryPersistence, setPersistence, signInWithPopup } from 'firebase/auth';
import type { FirebaseOptions } from 'firebase/app';

/** The hourly job that fills the sheet. It can reach only what is shared with it. */
const HELPER = `task-backup@${import.meta.env.VITE_FIREBASE_PROJECT_ID}.iam.gserviceaccount.com`;
const FOLDER = 'application/vnd.google-apps.folder', SHEET = 'application/vnd.google-apps.spreadsheet';

export interface DriveLink { email: string; folderUrl: string; sheetUrl: string; sheetId: string; connectedAt: number }

async function call(token: string, method: string, path: string, body?: unknown) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error?.message ?? `Google Drive answered ${res.status}`);
  return res.json();
}

/** Finds the file this app made earlier in the account, or makes it. */
async function ensure(token: string, kind: string, name: string, mimeType: string, parent?: string) {
  const q = `appProperties has { key='planner' and value='${kind}' } and trashed = false${parent ? ` and '${parent}' in parents` : ''}`;
  const { files } = await call(token, 'GET', `?fields=files(id,webViewLink)&q=${encodeURIComponent(q)}`);
  return (files[0] ?? await call(token, 'POST', '?fields=id,webViewLink', { name, mimeType, appProperties: { planner: kind }, ...(parent && { parents: [parent] }) })) as { id: string; webViewLink: string };
}

export async function prepareDrive(token: string, email: string): Promise<DriveLink> {
  const folder = await ensure(token, 'folder', 'Priority Planner', FOLDER);
  const sheet = await ensure(token, 'sheet', 'Priority Planner tasks', SHEET, folder.id);
  const { permissions } = await call(token, 'GET', `/${sheet.id}?fields=permissions(emailAddress,role)`);
  if (!permissions?.some((p: { emailAddress?: string; role: string }) => p.emailAddress === HELPER && p.role === 'writer')) {
    await call(token, 'POST', `/${sheet.id}/permissions?sendNotificationEmail=false`, { type: 'user', role: 'writer', emailAddress: HELPER });
  }
  return { email, folderUrl: folder.webViewLink, sheetUrl: sheet.webViewLink, sheetId: sheet.id, connectedAt: Date.now() };
}

/** Lets the person choose any Google account. Uses a separate sign-in, so the planner's own account stays as it is. */
export async function connectDrive(config: FirebaseOptions): Promise<DriveLink> {
  const app = initializeApp(config, 'drive');
  try {
    const auth = getAuth(app);
    void setPersistence(auth, inMemoryPersistence);
    const google = new GoogleAuthProvider();
    // Only files this app makes. It can't see anything else in the Drive.
    google.addScope('https://www.googleapis.com/auth/drive.file');
    google.setCustomParameters({ prompt: 'select_account consent' });
    const result = await signInWithPopup(auth, google);
    const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
    if (!token) throw new Error('Google gave no access');
    return await prepareDrive(token, result.user.email ?? '');
  } finally {
    await deleteApp(app);
  }
}
