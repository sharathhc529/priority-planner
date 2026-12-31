import { HOURS, MOST_SPLITS, setSplits, slotName, useSplits } from './todo';

/** How the next 24 hours are divided in To Do. */
export function SlotPicker() {
  const l = useSplits();
  return <div className="slotpick">
    <div className="lab">To Do slots: split the day after</div>
    <div className="chips" role="group" aria-label="Split the day after">{HOURS.map((h) => <button type="button" key={h} aria-pressed={l.includes(h)} disabled={!l.includes(h) && l.length >= MOST_SPLITS} onClick={() => setSplits(l.includes(h) ? l.filter((x) => x !== h) : [...l, h])}>{h}h</button>)}</div>
    <small>{l.length ? [...l, 24].map((_, n) => slotName(n, l)).join(' · ') : 'One list for the next 24 hours. Pick hours to divide it.'}</small>
  </div>;
}
