import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Public web config (safe to ship). Set these as VITE_FIREBASE_* variables.
const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId);

let app, auth, db;
if (isFirebaseConfigured) {
  app = initializeApp(cfg);
  auth = getAuth(app);
  db = getFirestore(app);
}

let authPromise;
// Anonymous sign-in: every phone gets a stable anonymous user id, no login screen.
export function ensureUser() {
  if (!isFirebaseConfigured) return Promise.reject(new Error('Firebase is not configured for this build.'));
  if (!authPromise) {
    authPromise = (auth.currentUser ? Promise.resolve(auth.currentUser) : signInAnonymously(auth).then((c) => c.user)).catch((e) => {
      authPromise = null;
      throw e;
    });
  }
  return authPromise;
}

export { db };
