import { useEffect, useState } from 'react';
import type { DriveLink } from '../store/drive';

export interface DriveStore { watch(cb: (d: DriveLink | null) => void): () => void; connect(): Promise<void> }

export function DriveCard({ drive }: { drive: DriveStore }) {
  const [link, setLink] = useState<DriveLink | null | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => drive.watch(setLink), [drive]);
  const connect = async () => {
    setBusy(true); setError('');
    try { await drive.connect(); } catch (e) { setError(`Google Drive isn't connected: ${(e as { code?: string }).code ?? (e as Error).message}`); }
    setBusy(false);
  };
  return <>
    <div className="lab">Google Drive</div>
    {link ? <>
      <a className="btn full" href={link.folderUrl} target="_blank" rel="noreferrer">Open the Priority Planner folder</a>
      <p>In {link.email}'s Drive. The sheet there is refreshed about every hour, even when this app is closed. It's a copy, so change tasks here, not in the sheet.</p>
      <button className="link left" disabled={busy} onClick={connect}>{busy ? 'Connecting…' : 'Use a different account'}</button>
    </> : <>
      <p>Keep a readable copy of your tasks in a Google Sheet, refreshed about every hour. Sign in once with any Google account.</p>
      <button className="btn full" disabled={busy || link === undefined} onClick={connect}>{busy ? 'Connecting…' : 'Connect Google Drive'}</button>
    </>}
    {error && <p className="warn" role="alert">{error}</p>}
  </>;
}
