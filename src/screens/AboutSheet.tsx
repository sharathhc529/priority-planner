import { useState } from 'react';
import { setSparks, sparksOn } from '../App';
import { BUILT, VERSION } from '../about';
import { CHANGES } from '../changes';
import type { Update } from '../update';
import { Icon } from '../Icon';
import { Privacy } from './Privacy';
import { Sheet } from '../Sheet';

export function AboutSheet({ close, up, feedback }: { close: () => void; up: Update; feedback?: () => void }) {
  const [on, setOn] = useState(sparksOn);
  return (
    <Sheet label="About" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>About</b></div>
      <h2>Priority Planner</h2>
      <p>Version {VERSION}, updated {new Date(BUILT).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <p>Three priorities at a time, one 15-minute block at a time. </p>
      {up.next ? <button className="btn green full" onClick={up.install}>Update to {up.next.version}</button>
        : <button className="btn full" disabled={up.checking} onClick={() => void up.check()}>{up.checking ? 'Checking…' : 'Check for a new version'}</button>}
      {up.said && <p role="status">{up.said}</p>}
      {feedback && <button className="btn full" onClick={feedback}>Send feedback</button>}
      {CHANGES.map(([v, list]) => <div key={v}><div className="lab">{v === VERSION ? `New in ${v}` : v}</div><ul>{list.map((c) => <li key={c}>{c}</li>)}</ul></div>)}
      <label className="tick"><input type="checkbox" checked={on} onChange={(e) => { setSparks(e.target.checked); setOn(e.target.checked); }} />Show a picture and words when I add a task</label>
      <Privacy />
      <a className="link" href="https://github.com/sharathhc529/priority-planner" target="_blank" rel="noreferrer">See the code on GitHub</a>
    </Sheet>
  );
}
