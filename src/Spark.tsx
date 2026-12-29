import { useEffect, useMemo } from 'react';
import type { Task } from './types';
import { picture, sparkOf, wordsFor } from './spark';

/** A task's own picture, with its words written on it. */
function Spark({ t }: { t: Pick<Task, 'id' | 'spark'> }) {
  const svg = useMemo(() => picture(t.id, sparkOf(t.id, t.spark)), [t.id, t.spark]);
  return <figure className="spark"><div className="art" dangerouslySetInnerHTML={{ __html: svg }} /><figcaption>{wordsFor(t.id, t.spark)}</figcaption></figure>;
}

/** Shown for a few seconds when a task is made. It never blocks what you're doing. */
export function SparkMoment({ t, close, off }: { t: Task; close: () => void; off: () => void }) {
  useEffect(() => { const h = setTimeout(close, 7000); return () => clearTimeout(h); }, [t.id, close]);
  return (
    <div className="moment" role="status">
      <Spark t={t} />
      <p>Added to {t.status === 'priority' ? 'Priority' : 'Stored'}</p>
      <div className="row"><button className="btn green small grow" onClick={close}>Let's go</button><button className="btn quiet small" onClick={off}>Turn these off</button></div>
    </div>
  );
}
