import { useState } from 'react';
import { cleanTag, MAX_TAG, rememberTag, sameTag, tagColor, tagsOf, without, withTag } from './tags';
import type { Task } from './types';

export const Dot = ({ tag }: { tag: string }) => <i className="dot" style={{ background: tagColor(tag) }} />;
export const TagLine = ({ t }: { t: Task }) => (tagsOf(t).length ? <span className="tagline">{tagsOf(t).map((x) => <span key={x}><Dot tag={x} />{x}</span>)}</span> : null);

/** Tap to add or remove a tag, or type a new one. */
export function TagPicker({ all, value, onChange }: { all: string[]; value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const list = value.reduce(withTag, all), on = (tag: string) => value.some((v) => sameTag(v, tag));
  const add = () => { const t = cleanTag(text); if (t) { const known = list.find((x) => sameTag(x, t)) ?? t; rememberTag(known); onChange(withTag(value, known)); } setText(''); setOpen(false); };
  return (
    <div className="chips" role="group" aria-label="Tags">
      {list.map((tag) => <button type="button" key={tag} aria-pressed={on(tag)} onClick={() => onChange(on(tag) ? without(value, tag) : withTag(value, tag))}><Dot tag={tag} />{tag}</button>)}
      {open ? <span className="newtag"><input aria-label="New tag" placeholder="New tag" maxLength={MAX_TAG} autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><button type="button" onClick={add}>{cleanTag(text) ? 'Add' : 'Cancel'}</button></span>
        : <button type="button" className="plusone" onClick={() => setOpen(true)}>New tag</button>}
    </div>
  );
}
