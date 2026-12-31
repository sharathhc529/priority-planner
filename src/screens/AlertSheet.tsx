import { useState } from 'react';
import { setSparks, sparksOn } from '../App';
import { setSlotsOn, slotsOn } from '../slots';
import type { Alerts } from '../alerts';
import { AccountCard, type AccountProps } from './AccountCard';
import { LimitPicker } from '../LimitPicker';
import { SlotPicker } from '../SlotPicker';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

export function AlertSheet({ al, close, calendar, account, links }: { links: [string, () => void][]; account: AccountProps; al: Alerts; close: () => void; calendar: boolean }) {
  const [pics, setPics] = useState(sparksOn);
  const [appts, setAppts] = useState(slotsOn);
  return (
    <Sheet label="Settings" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Settings</b></div>
      <AccountCard {...account} />
      <label className="pick"><input type="checkbox" checked={pics} onChange={(e) => { setSparks(e.target.checked); setPics(e.target.checked); }} /><span><b>Picture and quote for new tasks</b><small>A new one each time you add a task</small></span></label>
      <label className="pick"><input type="checkbox" checked={appts} onChange={(e) => { setSlotsOn(e.target.checked); setAppts(e.target.checked); }} /><span><b>Appointments</b><small>Offer times people can book, from the + button and Calendar</small></span></label>
      <LimitPicker />
      <SlotPicker />
      <label className="pick"><input type="checkbox" checked={al.on} onChange={al.toggle} /><span><b>Remind me on this device</b><small>For everything in Reminders, when a block ends, 30 min before a deadline, when a To Do time comes, 10 min before a meeting, at the time itself, and when a new version is out</small></span></label>
      <label className="pick"><input type="checkbox" checked={al.sound} onChange={al.toggleSound} /><span><b>Knock sound</b><small>Three short knocks</small></span></label>
      {al.on && al.can && al.permission !== 'granted' && <p className="warn">Notifications are blocked for this site, so you'll only hear the knock while the app is open. Allow them in your browser's site settings.</p>}
      <button className="btn full" onClick={al.test}>Try the reminder</button>
      <p>Reminders work while the app is open or was used recently. Phones pause apps that have been closed for a while.{calendar && ' For a reminder that always arrives, tick “Add to Google Calendar” when you save.'}</p>
      <div className="links">{links.map(([name, open]) => <button key={name} onClick={open}>{name}<Icon name="next" /></button>)}</div>
    </Sheet>
  );
}
