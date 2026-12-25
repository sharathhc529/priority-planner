import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, setDoc, writeBatch } from 'firebase/firestore';
import type { Item, Store } from '../types';
import type { DriveStore } from '../screens/DriveCard';
import { connectDrive, type DriveLink } from './drive';
import { readLocal } from './local';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
const app = initializeApp(config);
const auth = getAuth(app);
// Keeps a copy on the device, so the app works offline and syncs later.
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

export const watchUser = (cb: (u: User | null) => void) => onAuthStateChanged(auth, cb);
// Popup, because redirect sign-in needs the app on Firebase's own domain.
// Always asks which account, so the right one is used on every device.
export const signIn = () => signInWithPopup(auth, new GoogleAuthProvider().setCustomParameters({ prompt: 'select_account' }));
export const leave = () => signOut(auth);

/** Asks for a calendar of the app's own. It can't see or change any other calendar. */
export async function calendarAccess() {
  const user = auth.currentUser!;
  const google = new GoogleAuthProvider();
  google.addScope('https://www.googleapis.com/auth/calendar.app.created');
  google.setCustomParameters({ login_hint: user.email ?? '' });
  const token = GoogleAuthProvider.credentialFromResult(await reauthenticateWithPopup(user, google))?.accessToken;
  if (!token) throw new Error('Google gave no access');
  return token;
}

/** Remembers which Drive the hourly copy goes to. The hourly job reads the same record. */
export function driveStore(uid: string): DriveStore {
  const place = doc(db, 'users', uid, 'settings', 'drive');
  return {
    watch: (cb) => onSnapshot(place, (s) => cb((s.data() as DriveLink | undefined) ?? null), () => cb(null)),
    connect: async () => setDoc(place, await connectDrive(config)),
  };
}

const MOVED = 'now.movedToCloud';

export function cloudStore(uid: string): Store {
  const items = collection(db, 'users', uid, 'items');
  let fail: (m: string) => void = () => {};
  const put = async (changed: Item[]) => {
    for (let n = 0; n < changed.length; n += 400) {
      const batch = writeBatch(db);
      changed.slice(n, n + 400).forEach((i) => batch.set(doc(items, i.id), i));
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
        // First sign-in: bring along tasks made in this browser before syncing was on.
        if (!snap.metadata.fromCache && !localStorage.getItem(MOVED)) {
          localStorage.setItem(MOVED, '1');
          try {
            const have = new Set(snap.docs.map((d) => d.id));
            const old = readLocal().filter((i) => !have.has(i.id));
            if (old.length) put(old).catch((e) => { localStorage.removeItem(MOVED); fail(`Earlier tasks not copied: ${e.code ?? e.message}`); });
          } catch (e) { onError((e as Error).message); }
        }
      }, (e) => onError(`Can't reach your tasks: ${e.code}`));
    },
  };
}
