import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signOut, type User } from 'firebase/auth';
import { clearIndexedDbPersistence, collection, doc, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, serverTimestamp, setDoc, terminate, waitForPendingWrites, writeBatch } from 'firebase/firestore';
import type { Item, Store } from '../types';
import type { DriveStore } from '../screens/DriveCard';
import { askGoogle, DRIVE, whoIs } from '../google';
import { prepareSheet, type DriveLink } from './drive';
import { BRING, readLocal, retireLocal } from './local';

const env = import.meta.env;
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});
const auth = getAuth(app);
// Keeps a copy on the device, so the app works offline and syncs later.
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

const OWNER = 'now.owner';
/** Asks the database itself. Its rules open only for the owner, so no name needs to be written here. */
async function isOwner(user: User) {
  if (localStorage.getItem(OWNER) === user.uid) return true;
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${env.VITE_FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${user.uid}/settings/drive`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
    if (res.status === 403) return false;
    if (res.ok || res.status === 404) localStorage.setItem(OWNER, user.uid);
  } catch { /* offline: let the device copy show */ }
  return true;
}
export const watchUser = (cb: (u: User | null) => void) => onAuthStateChanged(auth, async (u) => {
  if (!u || await isOwner(u)) return cb(u);
  // Someone else: Firebase has noted their name and email, and that is all it is for.
  await signOut(auth);
});
/** Adds the person to this project's list of users. True only for the owner, whose tasks live here. */
export async function enter(token: string) {
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(null, token));
  if (await isOwner(user)) return true;
  if (auth.currentUser) await signOut(auth);
  return false;
}

/** Notes once that someone began as a guest. The rules allow adding only: it can't be read, changed or added to from the app. */
export function noteGuest(g: { name: string; email: string; city?: string; country?: string }) {
  // Offline, it waits on the device and goes later. It never holds anyone up.
  setDoc(doc(db, 'guests', crypto.randomUUID()), { ...g, at: serverTimestamp() }).catch(() => {});
}

/** Signs out and removes this person's copy from the device, so the next one can't see it. */
export async function leave() {
  const saved = await Promise.race([waitForPendingWrites(db).then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 5000))]);
  if (!saved) throw new Error('Some changes are not saved to your account yet. Connect to the internet, then sign out.');
  await signOut(auth);
  await wipe();
}
async function wipe() {
  sessionStorage.clear();
  ['now.draft', OWNER].forEach((k) => localStorage.removeItem(k));
  await terminate(db);
  await clearIndexedDbPersistence(db).catch(() => {});
  location.reload();
}

/** Remembers which Drive the hourly copy goes to. The hourly job reads the same record. */
export function driveStore(uid: string): DriveStore {
  const place = doc(db, 'users', uid, 'settings', 'drive');
  return {
    watch: (cb) => onSnapshot(place, (s) => cb((s.data() as DriveLink | undefined) ?? null), () => cb(null)),
    connect: async () => {
      const { token } = await askGoogle(['email', 'profile', DRIVE], { choose: true });
      await setDoc(place, await prepareSheet(token, (await whoIs(token)).email));
    },
  };
}

export function cloudStore(uid: string): Store {
  const items = collection(db, 'users', uid, 'items');
  let fail: (m: string) => void = () => {};
  const put = async (changed: Item[]) => {
    for (let n = 0; n < changed.length; n += 400) {
      const batch = writeBatch(db);
      changed.slice(n, n + 400).forEach((i) => batch.set(doc(items, i.id), { ...i, touched: Date.now() }));
      // Offline, this waits for the connection. The device copy already has the change.
      await batch.commit();
    }
  };
  const send = (changed: Item[]) => put(changed).catch((e) => fail(`Not saved to the cloud: ${e.code ?? e.message}`));
  return {
    mode: 'cloud',
    put: (changed) => void send(changed),
    subscribe(onItems, onError) {
      fail = onError;
      return onSnapshot(items, { includeMetadataChanges: true }, (snap) => {
        onItems(snap.docs.map((d) => d.data() as Item));
        // A guest who just signed in: their tasks come too, once the account's own have arrived.
        if (!snap.metadata.fromCache && sessionStorage.getItem(BRING)) {
          sessionStorage.removeItem(BRING);
          try {
            const have = new Set(snap.docs.map((d) => d.id));
            const old = readLocal().filter((i) => !have.has(i.id));
            put(old).then(retireLocal, (e) => fail(`Your guest tasks are still on this device, but were not copied: ${e.code ?? e.message}`));
          } catch (e) { onError((e as Error).message); }
        }
      }, (e) => onError(`Can't reach your tasks: ${e.code}`));
    },
  };
}
