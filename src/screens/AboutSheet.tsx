import { BUILT, CHANGES, VERSION } from '../about';
import { Icon } from '../Icon';
import { Privacy } from './Privacy';
import { Sheet } from '../Sheet';

export function AboutSheet({ close }: { close: () => void }) {
  return (
    <Sheet label="About" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>About</b></div>
      <h2>Priority Planner</h2>
      <p>Version {VERSION}, updated {new Date(BUILT).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <p>Three priorities at a time, one 15-minute block at a time. It's a web app, so it updates itself: close it and open it again to get the newest version.</p>
      {CHANGES.map(([v, list]) => <div key={v}><div className="lab">{v === VERSION ? `New in ${v}` : v}</div><ul>{list.map((c) => <li key={c}>{c}</li>)}</ul></div>)}
      <Privacy />
      <a className="link" href="https://github.com/sharathhc529/priority-planner" target="_blank" rel="noreferrer">See the code on GitHub</a>
    </Sheet>
  );
}
