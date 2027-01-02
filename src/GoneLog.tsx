import { plain, Rich } from './Rich';
import type { Actions } from './App';
import type { Item } from './types';
import { Icon } from './Icon';
import { clock } from './logic';
import { longDate } from './repeat';

const KIND = { task: 'Task', event: 'Event', repeat: 'Reminder', slots: 'Appointment times', note: 'Note', day: 'Day sheet' };

/** One deleted item in a log, with the way back. */
export const GoneRow = ({ i, a }: { i: Item; a: Actions }) => (
  <div className="gone"><Icon name="close" /><span className="grow"><b><Rich text={i.title} /></b><small>{i.type === 'repeat' ? '' : `${KIND[i.type]}, `}{i.type === 'repeat' ? 'Deleted' : 'deleted'} {longDate(i.deletedAt!)}, {clock(i.deletedAt!)}</small></span>
    <button className="btn small" aria-label={`Bring back ${plain(i.title)}`} onClick={() => a.restore(i)}>Bring back</button></div>
);
