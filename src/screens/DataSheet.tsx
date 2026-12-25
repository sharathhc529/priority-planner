import { useState } from 'react';
import type { Actions } from '../App';
import type { Item } from '../types';
import { isTask, mergeNewer, parseBackup } from '../logic';
import { DriveCard, type DriveStore } from './DriveCard';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

export function DataSheet({ items, a, close, cloud, onLeave, demo, drive }: { drive?: DriveStore; items: Item[]; a: Actions; close: () => void; cloud: boolean; onLeave?: () => void; demo?: boolean }) {
  const [msg, setMsg] = useState('');
  const [text, setText] = useState('');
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
      <p>{cloud ? 'Saved to your Google account, with a copy on this device for when you are offline.' : 'Saved in this browser only. Clearing its site data erases your tasks, so keep a backup until syncing is on.'}</p>
      <div className="row">
        <button className="btn dark grow" onClick={copy}>Copy backup</button>
        {!demo && <button className="btn grow" onClick={download}>Download</button>}
      </div>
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
      {onLeave && <button className="btn quiet full" onClick={onLeave}>Sign out</button>}
    </Sheet>
  );
}
