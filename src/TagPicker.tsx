import { useState } from 'react';
import { cleanTag, MAX_TAG, rememberTag, sameTag, tagColor, tagsOf, without, withTag } from './tags';
import type { Quad, Task } from './types';
import { BOXES, boxOf, builtIn } from './boxes';

export const Dot = ({ tag }: { tag: string }) => <i className="dot" style={{ background: tagColor(tag) }} />;
/** The built-in tag shows only when it was chosen, as every task has one. */
export const TagLine = ({ t }: { t: Task }) => (tagsOf(t).length || t.quad ? <span className="tagline">{t.quad && <span><i className="dot" style={{ background: boxOf(t.quad).colour }} />{boxOf(t.quad).name}</span>}{tagsOf(t).map((x) => <span key={x}><Dot tag={x} />{x}</span>)}</span> : null);

/** Tap to add or remove a tag, or type a new one. */
export function TagPicker({ all, value, onChange }: { all: string[]; value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const list = value.reduce(withTag, all), on = (tag: string) => value.some((v) => sameTag(v, tag));
  const add = () => { const t = cleanTag(text); if (t && !builtIn(t)) { const known = list.find((x) => sameTag(x, t)) ?? t; rememberTag(known); onChange(withTag(value, known)); } setText(''); setOpen(false); };
  return (
    <div className="chips" role="group" aria-label="Tags">
      {list.map((tag) => <button type="button" key={tag} aria-pressed={on(tag)} onClick={() => onChange(on(tag) ? without(value, tag) : withTag(value, tag))}><Dot tag={tag} />{tag}</button>)}
      {open ? <span className="newtag"><input aria-label="New tag" placeholder="New tag" maxLength={MAX_TAG} autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><button type="button" onClick={add}>{cleanTag(text) ? 'Add' : 'Cancel'}</button></span>
        : <button type="button" className="plusone" onClick={() => setOpen(true)}>New tag</button>}
    </div>
  );
}

/** One of the four built-in tags, or none, which leaves the app to place it. */
export const BoxPicker = ({ value, onChange }: { value: Quad | null; onChange: (q: Quad | null) => void }) => (
  <div className="chips" role="group" aria-label="Built-in tag">{BOXES.map((b) => <button type="button" key={b.q} aria-pressed={value === b.q} title={b.hint} onClick={() => onChange(value === b.q ? null : b.q)}><i className="dot" style={{ background: b.colour }} />{b.name}</button>)}</div>
);
