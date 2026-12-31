import type { ReactNode } from 'react';
import { TabIcon, type Art } from './TabIcon';
import { Icon } from './Icon';

/** The same two buttons, in the same place, on every tab. */
export function Header({ title, sub, settings, add, what = 'Add a task', icon, children }: { icon?: Art; what?: string; title: string; sub: string; settings: () => void; add?: () => void; children?: ReactNode }) {
  return (
    <header>
      <div className="grow"><h1>{icon && <TabIcon name={icon} size={26} />}{title}</h1><p>{sub}</p></div>
      {children}
      <button className="bell" aria-label="Settings" onClick={settings}><Icon name="gear" /></button>
      {add && <button className="add" aria-label={what} onClick={add}><Icon name="plus" /><span>{what}</span></button>}
    </header>
  );
}
