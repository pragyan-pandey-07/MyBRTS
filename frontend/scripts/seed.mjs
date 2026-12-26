// Loads SAMPLE community data into Firestore for demos and testing.
//
//   npm run seed              reports + live buses (+ posts, created once)
//   npm run seed -- --no-posts     skip the discussion-board posts
//   npm run seed -- --posts-only   only the board posts (safe to re-run)
//
// Notes
// - Reports only show in the app for 1 hour and live buses for 3 minutes, so run this just
//   before a demo. Board posts are permanent; they use fixed ids, so re-running will not
//   duplicate them (the database rules block edits, which this script treats as "already there").
// - Everything goes through the same anonymous sign-in and security rules as the real app,
//   so it also doubles as a check that the rules and database are set up correctly.
// - Each "rider" is a separate anonymous user, so confirmations come from different people.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore, collection, addDoc, doc, setDoc, updateDoc, arrayUnion, serverTimestamp, Timestamp, setLogLevel,
} from 'firebase/firestore';

setLogLevel('silent'); // denied re-writes are expected and handled below
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(
  readFileSync(join(root, '.env.production'), 'utf8')
    .split('\n').filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const cfg = {
  apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID, storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID, appId: env.VITE_FIREBASE_APP_ID,
};
if (!cfg.apiKey || !cfg.projectId) throw new Error('Firebase config missing in frontend/.env.production');
const withPosts = !process.argv.includes('--no-posts');
const postsOnly = process.argv.includes('--posts-only');

// ---- sample content ----
const RIDERS = ['Riya', 'Amit', 'Neha', 'Karan', 'Sana', null];

const REPORTS = [
  // [rider, type, route, stop, note]
  [0, 'crowded', '201', 'Railway Station', 'Very crowded at the morning peak, standing room only'],
  [1, 'late', '201', 'Telibandha', 'About 10 minutes behind schedule'],
  [2, 'ontime', '101', 'HNLU', 'Right on time today'],
  [3, 'ac', '105', 'CBD', 'AC not cooling in this bus'],
  [4, 'skipped', '202', 'Sector 15', 'Bus did not stop here'],
  [5, 'clean', '203', 'Ekatm Path', 'Clean bus and a friendly driver'],
  [1, 'unsafe', '102', 'Muktangan', 'Stop is poorly lit after dark'],
  [0, 'breakdown', 'F-01', 'Nawagaon', 'Feeder bus broke down, waiting for a replacement'],
];
// confirmations: [report index, [rider indexes who confirm]]
const CONFIRMS = [[0, [1, 2, 3]], [1, [0, 4]], [3, [2]], [4, [0, 1, 5]], [6, [3, 4]]];

const LIVE = [
  // [rider, route, heading, current, next, lat, lng]
  [0, '201', 'HNLU', 'Sector 15', 'CBD', 21.2105, 81.6890],
  [2, '101', 'Railway Station', 'IIM', 'Sector 30', 21.1520, 81.7710],
  [4, '105', 'Railway Station', 'North Block', 'Ekatm Path', 21.1860, 81.7240],
];

const POSTS = [
  // [id, rider, board, body, parentId]
  ['seed-general-1', 1, 'general', 'Does anyone know the first bus from Railway Station on Sundays?', null],
  ['seed-general-1-r1', 0, 'general', 'The first weekend bus on route 201 leaves at 07:15 AM.', 'seed-general-1'],
  ['seed-general-2', 3, 'general', 'The new timetable app is really useful, thanks to everyone sharing buses!', null],
  ['seed-lost-1', 2, 'lostfound', 'Lost a blue water bottle on BRT 105 near CBD yesterday evening.', null],
  ['seed-lost-1-r1', 4, 'lostfound', 'Check with the CBD stop counter, they usually keep found items.', 'seed-lost-1'],
  ['seed-lost-2', 5, 'lostfound', 'Found an umbrella on the seat of BRT 201. Handed to the driver.', null],
  ['seed-safety-1', 1, 'safety', 'Muktangan stop is dark after 8 PM. Better lighting would help.', null],
  ['seed-safety-1-r1', 2, 'safety', 'Agree. Travel in groups if you can until it is fixed.', 'seed-safety-1'],
];

// ---- run ----
const riders = [];
for (let i = 0; i < RIDERS.length; i++) {
  const app = initializeApp(cfg, `rider-${i}`);
  const auth = getAuth(app);
  const cred = await signInAnonymously(auth);
  riders.push({ name: RIDERS[i], uid: cred.user.uid, db: getFirestore(app) });
}
console.log(`Signed in ${riders.length} anonymous riders`);

if (!postsOnly) {
const reportIds = [];
for (const [r, type, route, stop, note] of REPORTS) {
  const who = riders[r];
  const ref = await addDoc(collection(who.db, 'reports'), {
    uid: who.uid, nickname: who.name, type, route, stop, note, confirmedBy: [],
    createdAt: serverTimestamp(), expireAt: Timestamp.fromMillis(Date.now() + 24 * 3600 * 1000),
  });
  reportIds.push(ref.id);
}
console.log(`Created ${reportIds.length} reports`);

let confirms = 0;
for (const [idx, by] of CONFIRMS) {
  for (const r of by) {
    await updateDoc(doc(riders[r].db, 'reports', reportIds[idx]), { confirmedBy: arrayUnion(riders[r].uid) });
    confirms++;
  }
}
console.log(`Added ${confirms} confirmations`);

for (const [r, route, heading, cur, next, lat, lng] of LIVE) {
  const who = riders[r];
  await setDoc(doc(who.db, 'live', who.uid), {
    uid: who.uid, nickname: who.name, route, heading, current_stop: cur, next_stop: next, lat, lng,
    updatedAt: serverTimestamp(), expireAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
  });
}
console.log(`Shared ${LIVE.length} live buses (visible for 3 minutes)`);

}

if (withPosts) {
  let made = 0, skipped = 0;
  for (const [id, r, board, body, parentId] of POSTS) {
    const who = riders[r];
    try {
      await setDoc(doc(who.db, 'posts', id), {
        uid: who.uid, nickname: who.name, board, body, parentId, createdAt: serverTimestamp(),
      });
      made++;
    } catch (e) {
      if (String(e.code || e.message).includes('permission')) skipped++; // already exists (rules block edits)
      else throw e;
    }
    await new Promise((res) => setTimeout(res, 150)); // keep post order readable
  }
  console.log(`Posts: ${made} created, ${skipped} already existed`);
}
console.log('Done. Reports stay visible for 1 hour, live buses for 3 minutes.');
process.exit(0);
