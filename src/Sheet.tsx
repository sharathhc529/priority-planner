import { useEffect, useRef, type ReactNode } from 'react';

/** Bottom sheet on a phone, dialog on a wide screen. Escape and the backdrop close it. */
export function Sheet({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => {
      // Closing a file picker inside the sheet also sends "cancel". Only the sheet's own one counts.
      if (e.target !== ref.current) return;
      e.preventDefault(); close();
    }} onMouseDown={(e) => { if (e.target === ref.current) close(); }}>
      <div className="sheet">{children}</div>
    </dialog>
  );
}
