/** Files this app makes in someone's Google Drive. */
const HELPER = `task-backup@${import.meta.env.VITE_FIREBASE_PROJECT_ID}.iam.gserviceaccount.com`;
const FOLDER = 'application/vnd.google-apps.folder', SHEET = 'application/vnd.google-apps.spreadsheet';

export interface DriveLink { email: string; folderUrl: string; sheetUrl: string; sheetId: string; connectedAt: number }
export class DriveError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

export async function drive(token: string, method: string, url: string, body?: string) {
  const res = await fetch(`https://www.googleapis.com/${url}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body !== undefined && { 'Content-Type': 'application/json' }) }, body });
  if (!res.ok) throw new DriveError(res.status, (await res.json().catch(() => null))?.error?.message ?? `Google Drive answered ${res.status}`);
  return res;
}
const files = async (token: string, method: string, path: string, body?: unknown) => (await drive(token, method, `drive/v3/files${path}`, body === undefined ? undefined : JSON.stringify(body))).json();

/** Finds the file this app made earlier in the account, or makes it. The oldest wins if two devices made one at once. */
export async function ensure(token: string, kind: string, name: string, mimeType: string, parent?: string) {
  const q = `appProperties has { key='planner' and value='${kind}' } and trashed = false`;
  const found = await files(token, 'GET', `?orderBy=createdTime&fields=files(id,webViewLink)&q=${encodeURIComponent(q)}`);
  return (found.files[0] ?? await files(token, 'POST', '?fields=id,webViewLink', { name, mimeType, appProperties: { planner: kind }, ...(parent && { parents: [parent] }) })) as { id: string; webViewLink: string };
}
export const ensureFolder = (token: string) => ensure(token, 'folder', 'Priority Planner', FOLDER);

/** The sheet the hourly job fills. The job can reach only what is shared with it. */
export async function prepareSheet(token: string, email: string): Promise<DriveLink> {
  const folder = await ensureFolder(token);
  const sheet = await ensure(token, 'sheet', 'Priority Planner tasks', SHEET, folder.id);
  const { permissions } = await files(token, 'GET', `/${sheet.id}?fields=permissions(emailAddress,role)`);
  if (!permissions?.some((p: { emailAddress?: string; role: string }) => p.emailAddress === HELPER && p.role === 'writer')) {
    await files(token, 'POST', `/${sheet.id}/permissions?sendNotificationEmail=false`, { type: 'user', role: 'writer', emailAddress: HELPER });
  }
  return { email, folderUrl: folder.webViewLink, sheetUrl: sheet.webViewLink, sheetId: sheet.id, connectedAt: Date.now() };
}
