import { Fragment, useRef, type KeyboardEvent, type ReactNode } from 'react';

/** Titles are styled with the same marks as Slack: *bold* _italic_ ~struck~ `code`. The marks are kept in the title itself. */
type Mark = '*' | '_' | '~' | '`';
type Bit = string | { mark: Mark; in: Bit[] };
// A mark counts only at the edge of a word, so 2*3*4 and my_file_name stay as they are.
const FIND = /(^|(?![*_])[\s\p{P}])([*_~`])(?!\2|\s)(\S|\S.*?\S)\2(?=$|(?![*_])[\s\p{P}])/u;

function parse(text: string): Bit[] {
  const m = FIND.exec(text);
  if (!m) return text ? [text] : [];
  const mark = m[2] as Mark, before = text.slice(0, m.index) + m[1];
  return [...(before ? [before] : []), { mark, in: mark === '`' ? [m[3]] : parse(m[3]) }, ...parse(text.slice(m.index + m[0].length))];
}
const words = (b: Bit): string => (typeof b === 'string' ? b : b.in.map(words).join(''));
/** The title without its marks, for anywhere that shows only plain text. */
export const plain = (text: string) => (/[*_~`]/.test(text) ? parse(text).map(words).join('') : text);

const NAME: Record<Mark, string> = { '*': 'fb', _: 'fi', '~': 'fs', '`': 'fc' };
const show = (b: Bit, n: number): ReactNode => (typeof b === 'string' ? <Fragment key={n}>{b}</Fragment> : <span key={n} className={NAME[b.mark]}>{b.in.map(show)}</span>);
export const Rich = ({ text }: { text: string }) => (/[*_~`]/.test(text) ? <>{parse(text).map(show)}</> : <>{text}</>);

const TOOLS: [Mark, string, string][] = [['*', 'Bold', 'B'], ['_', 'Italic', 'I'], ['~', 'Strikethrough', 'S'], ['`', 'Code', '<>']];

/** A title box with style buttons. They act on the selected words, or on the whole title when nothing is selected. */
export function TitleBox({ id, label, value, onChange, max, placeholder, autoFocus, lines, onEnter }: { id?: string; label?: string; value: string; onChange: (v: string) => void; max: number; placeholder: string; autoFocus?: boolean; lines?: number; onEnter?: () => void }) {
  const box = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const style = (mark: Mark) => {
    const el = box.current!;
    let from = el.selectionStart ?? 0, to = el.selectionEnd ?? 0;
    if (from === to) { from = 0; to = value.length; }
    // Marks must touch the words, so spaces at the ends are left out.
    while (from < to && /\s/.test(value[from])) from++;
    while (to > from && /\s/.test(value[to - 1])) to--;
    if (from === to) return el.focus();
    const part = value.slice(from, to);
    let next: string, a = from, b = to;
    if (part.length > 2 && part.startsWith(mark) && part.endsWith(mark)) { next = value.slice(0, from) + part.slice(1, -1) + value.slice(to); b = to - 2; }
    else if (value[from - 1] === mark && value[to] === mark) { next = value.slice(0, from - 1) + part + value.slice(to + 1); a = from - 1; b = to - 1; }
    else { next = value.slice(0, from) + mark + part + mark + value.slice(to); b = to + 2; }
    if (next.length > max) return;
    onChange(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a, b); });
  };
  const keys = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase(), mark: Mark | '' = e.shiftKey ? (k === 'x' ? '~' : k === 'c' ? '`' : '') : k === 'b' ? '*' : k === 'i' ? '_' : '';
      if (mark) { e.preventDefault(); return style(mark); }
    }
    if (onEnter && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onEnter(); }
  };
  const same = { ref: box, id, 'aria-label': label, value, maxLength: max, placeholder, autoFocus, onKeyDown: keys, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return <div className="titlebox">
    {lines ? <textarea {...same} rows={lines} /> : <input {...same} className="big" />}
    <div className="tools" role="group" aria-label="Title style">
      {TOOLS.map(([mark, name, sign]) => <button type="button" key={mark} className={NAME[mark]} aria-label={name} title={name} disabled={!value.trim()} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => style(mark)}>{sign}</button>)}
      {plain(value) !== value && <span className="look" aria-label="How it will look"><Rich text={value} /></span>}
    </div>
  </div>;
}
