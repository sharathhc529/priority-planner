import { Icon } from './Icon';

/** The few things worth noticing first, each a tap away. */
export interface Keybit { key: string; tone: 'red' | 'amber' | 'green' | 'blue'; big: string; text: string; open: () => void }
export const Keybits = ({ list }: { list: (Keybit | false | null | undefined | 0 | '')[] }) => {
  const l = list.filter((x): x is Keybit => Boolean(x));
  return l.length ? <div className="keybits">{l.map((k) => <button key={k.key} className={k.tone} onClick={k.open}><span><b>{k.big}</b>{k.text}</span><Icon name="next" /></button>)}</div> : null;
};
