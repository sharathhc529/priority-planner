import { useState } from 'react';
import type { Actions } from '../App';
import type { Item } from '../types';
import { isTask, mergeNewer, parseBackup } from '../logic';
import { DriveCard, type DriveStore } from './DriveCard';
import type { SyncState } from '../store/driveFile';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

export function DataSheet({ items, a, close, mode, onLeave, demo, drive, onSignIn, sync }: { drive?: DriveStore; items: Item[]; a: Actions; close: () => void; mode: 'local' | 'cloud' | 'drive'; sync?: SyncState | null; onLeave?: (force?: boolean) => Promise<void> | void; onSignIn?: () => void; demo?: boolean }) {
  const [msg, setMsg] = useState('');
  const [text, setText] = useState('');
  const [stuck, setStuck] = useState('');
  const [busy, setBusy] = useState(false);
  const attempt = async (what?: () => Promise<void> | void) => {
    setBusy(true); setStuck('');
    try { await what?.(); } catch (e) { setStuck((e as { code?: string }).code ?? (e as Error).message); }
    setBusy(false);
  };
  const backup = () => JSON.stringify({ app: 'now', version: 1, savedAt: new Date().toISOString(), items }, null, 2);
  const gone = items.filter(isTask).filter((t) => t.deletedAt).sort((x, y) => y.updatedAt - x.updatedAt).slice(0, 30);

  const copy = () => navigator.clipboard.writeText(backup()).then(() => setMsg('Backup copied. Paste it somewhere safe.'), () => { setText(backup()); setMsg('Copying is blocked here. Select the text below instead.'); });
  const download = () => {
    const url = URL.createObjectURL(new Blob([backup()], { type: 'application/json' }));
    const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
    Object.assign(document.createElement('a'), { href: url, download: `now-backup-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg('Backup downloaded.');
  };
  const restore = (raw: string) => {
    try {
      const add = mergeNewer(items, parseBackup(raw));
      // put() stamps a new time, which is right: the restore is the latest change.
      if (add.length) a.put(...add);
      setText('');
      setMsg(add.length ? `${add.length} item${add.length > 1 ? 's' : ''} restored.` : 'Everything in that backup is already here.');
    } catch { setMsg("That isn't a Now backup, so nothing was changed."); }
  };

  return (
    <Sheet label="Your data" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Your data</b></div>
      <p>{mode === 'cloud' ? 'Saved to your account, with a copy on this device for when you are offline.' : mode === 'drive' ? 'Saved in your own Google Drive, with a copy on this device. The person who runs this app has no copy of them.' : 'Saved in this browser only. Clearing its site data erases your tasks, so keep a backup or sign in.'}</p>
      {onSignIn && <><button className="btn green full" onClick={onSignIn}>Sign in with Google</button><p>Your guest tasks come with you, into your own Google Drive. Your name and email are shared with the person who runs this app, so they can see who uses it. Your tasks are not.</p></>}
      <div className="row">
        <button className="btn dark grow" onClick={copy}>Copy backup</button>
        {!demo && <button className="btn grow" onClick={download}>Download</button>}
      </div>
      {sync?.folderUrl && <a className="btn full" href={sync.folderUrl} target="_blank" rel="noreferrer">Open the Priority Planner folder</a>}
      {drive && <DriveCard drive={drive} />}
      <div className="lab">Restore from a backup</div>
      <input type="file" accept=".json,application/json" aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; f?.text().then(restore); }} />
      <textarea rows={2} aria-label="Backup text" placeholder="Or paste a backup here" value={text} onChange={(e) => setText(e.target.value)} />
      {text && <button className="btn full" onClick={() => restore(text)}>Restore pasted backup</button>}
      <p role="status" className="msg">{msg}</p>
      <div className="lab">Deleted</div>
      <div className="list">
        {gone.map((t) => <div className="card line" key={t.id}><span className="grow">{t.title}</span><button className="btn small" onClick={() => a.restore(t)}>Bring back</button></div>)}
        {!gone.length && <p className="empty">Nothing deleted.</p>}
      </div>
      {onLeave && <>
        <div className="lab">Account</div>
        <button className="btn full" disabled={busy} onClick={() => attempt(() => onLeave())}>Sign out</button>
        <p>Signing out also removes your tasks from this device. They stay in your {mode === 'drive' ? 'Google Drive' : 'account'}.</p>
        {stuck && mode === 'drive' && <button className="btn danger full" onClick={() => attempt(() => onLeave(true))}>Sign out anyway and lose unsynced changes</button>}
      </>}
      {stuck && <p className="warn" role="alert">{stuck}</p>}
    </Sheet>
  );
}
