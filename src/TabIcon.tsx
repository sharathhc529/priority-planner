import type { ReactNode } from 'react';

/** Each tab's own picture and colour. Buttons keep the plain icons in Icon.tsx. */
const ART = {
  // A bolt: do this now.
  now: <path d="M13.2 2.5L4.8 13.4h5.4L9.4 21.5l9-11.6h-5.7z" fill="#F7BE3B" stroke="#A86F00" />,
  // A clipboard with things ticked off.
  todo: <><rect x="4" y="4" width="16" height="17.5" rx="2.5" fill="#DDF1E4" stroke="#2C7A4B" /><path d="M9 2.8h6v3H9z" fill="#2C7A4B" stroke="#2C7A4B" /><path d="M7.3 11l1.2 1.2 2-2.2M7.3 16.4l1.2 1.2 2-2.2M13.3 11.4h3.4M13.3 16.8h3.4" stroke="#2C7A4B" /></>,
  // A flag marks what matters most.
  priority: <><path d="M6.4 4.2c3.6-2 6.2 1.9 11.8-.2l-2.1 4.9 2.1 4.6c-5.6 2.1-8.2-1.8-11.8.2z" fill="#F0644C" stroke="#B2341E" /><path d="M6.4 3v18.5" stroke="#6E3126" strokeWidth="2" /></>,
  // The parking sign.
  stored: <><rect x="2.8" y="2.8" width="18.4" height="18.4" rx="4.5" fill="#2F6FDB" stroke="#1F55B0" /><path d="M9.3 17.4V6.8h3.6a3.2 3.2 0 010 6.4H9.3" stroke="#fff" strokeWidth="2.3" /></>,
  remind: <><path d="M5.6 16.8v-5.9a6.4 6.4 0 0112.8 0v5.9l1.7 1.9H3.9z" fill="#FBAE57" stroke="#B85F0B" /><path d="M9.6 19a2.5 2.5 0 004.8 0" fill="#B85F0B" stroke="#B85F0B" /><path d="M12 2.6v1.8" stroke="#B85F0B" strokeWidth="2.2" /></>,
  calendar: <><rect x="3" y="4.5" width="18" height="16.5" rx="2.5" fill="#fff" stroke="#B2341E" /><path d="M3.4 9.3V7a2.2 2.2 0 012.2-2.2h12.8A2.2 2.2 0 0120.6 7v2.3z" fill="#F0644C" stroke="none" /><path d="M8 2.6v3.8M16 2.6v3.8" stroke="#6E3126" strokeWidth="2" /><path d="M7.7 13h.01M12 13h.01M16.3 13h.01M7.7 17h.01M12 17h.01" stroke="#2F6FDB" strokeWidth="2.6" /></>,
  tags: <><path d="M3.3 12.2V4.8a1.5 1.5 0 011.5-1.5h7.4l8.2 8.2a1.6 1.6 0 010 2.3l-6.6 6.6a1.6 1.6 0 01-2.3 0z" fill="#C4A8F0" stroke="#6B45B8" /><circle cx="7.8" cy="7.8" r="1.5" fill="#fff" stroke="#6B45B8" /></>,
  done: <><circle cx="12" cy="12" r="9.2" fill="#2F9E5B" stroke="#1E7541" /><path d="M7.7 12.3l3 3 5.7-6.2" stroke="#fff" strokeWidth="2.4" /></>,
  // Four boxes, as on the chart itself.
  chart: <><rect x="3" y="3" width="8" height="8" rx="2" fill="#F0644C" stroke="#B2341E" /><rect x="13" y="3" width="8" height="8" rx="2" fill="#6FBF8B" stroke="#2C7A4B" /><rect x="3" y="13" width="8" height="8" rx="2" fill="#F7BE3B" stroke="#A86F00" /><rect x="13" y="13" width="8" height="8" rx="2" fill="#C9CFCA" stroke="#717A73" /></>,
// A lit bulb.
  spark: <><circle cx="12" cy="10" r="9" fill="#FFE9A8" stroke="none" /><path d="M8.9 15.6c-1.9-1.3-3-3.2-3-5.5a6.1 6.1 0 0112.2 0c0 2.3-1.1 4.2-3 5.5v1.6H8.9z" fill="#F9B233" stroke="#A8590A" /><path d="M9.4 20h5.2" stroke="#A8590A" strokeWidth="2.2" /><path d="M10.4 10.6l1.6 1.6 1.6-1.6" stroke="#A8590A" /></>,
  // A note with its corner turned.
  notes: <><path d="M3.5 5.3A1.8 1.8 0 015.3 3.5h13.4a1.8 1.8 0 011.8 1.8v9.2l-6 6H5.3a1.8 1.8 0 01-1.8-1.8z" fill="#FFE07A" stroke="#A37400" /><path d="M20.5 14.5h-4.2a1.8 1.8 0 00-1.8 1.8v4.2z" fill="#FFF6D6" stroke="#A37400" /><path d="M7.3 8.3h9.2M7.3 12h5.6" stroke="#A37400" /></>,
  more: <><circle cx="6.5" cy="6.5" r="3" fill="#F7BE3B" /><circle cx="17.5" cy="6.5" r="3" fill="#F0644C" /><circle cx="6.5" cy="17.5" r="3" fill="#2F6FDB" /><circle cx="17.5" cy="17.5" r="3" fill="#2F9E5B" /></>,
} satisfies Record<string, ReactNode>;
export type Art = keyof typeof ART;

export const TabIcon = ({ name, size = 22 }: { name: Art; size?: number }) => (
  <svg className="icon tabicon" width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth={name === 'more' ? 0 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[name]}</svg>
);
