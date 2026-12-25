/** Sends a guest's name to the owner's script, once. It never touches the database. */
const TO = import.meta.env.VITE_FEEDBACK_URL as string | undefined;
const WAITING = 'now.guestNote';
export interface Guest { name: string; email: string; city?: string; country?: string }

/** Kept on the device until it has gone, so being offline doesn't lose it. */
export async function sendGuest(g?: Guest & { website?: string }) {
  try {
    if (g) localStorage.setItem(WAITING, JSON.stringify(g));
    const note = localStorage.getItem(WAITING);
    if (!note || !TO?.startsWith('https://script.google.com/')) return;
    const res = await fetch(TO, { method: 'POST', keepalive: true, body: JSON.stringify({ ...JSON.parse(note), kind: 'guest' }) });
    const d = await res.json();
    if (d.ok || d.why === 'empty') localStorage.removeItem(WAITING);
  } catch { /* tried again next time the app opens */ }
}
