import type { Tab } from '../App';
import { TabIcon } from '../TabIcon';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

export function MoreSheet({ calling, tabs, tab, go, close }: { calling: number; tabs: readonly (readonly [Tab, string])[]; tab: Tab; go: (t: Tab) => void; close: () => void }) {
  return (
    <Sheet label="More" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>More</b></div>
      <div className="moregrid">{tabs.map(([id, name]) => <button key={id} className="card" aria-current={tab === id ? 'page' : undefined} onClick={() => { close(); go(id); scrollTo(0, 0); }}><TabIcon name={id} size={26} />{name}{id === 'remind' && calling > 0 && <em>{calling}</em>}</button>)}</div>
    </Sheet>
  );
}
