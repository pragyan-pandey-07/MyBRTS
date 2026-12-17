// Community API backed by Firebase (Firestore + anonymous auth).
// The timetable stays bundled; only community features use the network.
import {
  collection, doc, addDoc, setDoc, deleteDoc, updateDoc, getDocs, query, where,
  orderBy, limit, serverTimestamp, arrayUnion, Timestamp,
} from 'firebase/firestore';
import { db, ensureUser, isFirebaseConfigured } from './firebase';

const REPORT_TTL_MS = 60 * 60 * 1000; // reports show for 1 hour
const LIVE_TTL_MS = 3 * 60 * 1000; // a shared bus disappears 3 min after last update
const DAY_MS = 24 * 60 * 60 * 1000;

// Truthy when community features can run (kept for existing callers).
export function getApiBase() {
  return isFirebaseConfigured ? 'firebase' : '';
}
export function setApiBase() {}

export function getNickname() {
  return localStorage.getItem('nickname') || '';
}
export function setNickname(name) {
  localStorage.setItem('nickname', (name || '').trim().slice(0, 30));
}

const secs = (ts) => (ts && ts.toMillis ? ts.toMillis() / 1000 : Date.now() / 1000);
const nick = () => getNickname() || null;
const clean = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));

// Simple client-side throttle (Firestore rules also cap field sizes).
function throttle(key, windowMs, max) {
  const now = Date.now();
  const arr = JSON.parse(localStorage.getItem(key) || '[]').filter((t) => now - t < windowMs);
  if (arr.length >= max) throw new Error('Slow down, try again in a few minutes');
  arr.push(now);
  localStorage.setItem(key, JSON.stringify(arr));
}

export const api = {
  health: async () => {
    await ensureUser();
    return { ok: true };
  },

  listReports: async (params = {}) => {
    const user = await ensureUser();
    const since = Timestamp.fromMillis(Date.now() - REPORT_TTL_MS);
    const snap = await getDocs(query(collection(db, 'reports'), where('createdAt', '>', since), orderBy('createdAt', 'desc'), limit(100)));
    let reports = snap.docs.map((d) => {
      const r = d.data();
      const by = r.confirmedBy || [];
      return {
        id: d.id, nickname: r.nickname, type: r.type, route: r.route, stop: r.stop, note: r.note,
        created_at: secs(r.createdAt), confirms: by.length,
        confirmed_by_me: by.includes(user.uid), mine: r.uid === user.uid,
      };
    });
    if (params.route) reports = reports.filter((r) => r.route === params.route);
    return { count: reports.length, reports, server_time: Date.now() / 1000 };
  },

  createReport: async (r) => {
    const user = await ensureUser();
    throttle('report_times', 5 * 60 * 1000, 5);
    await addDoc(collection(db, 'reports'), {
      uid: user.uid, nickname: nick(), type: r.type, route: clean(r.route, 10), stop: clean(r.stop, 60),
      note: clean(r.note, 200), confirmedBy: [], createdAt: serverTimestamp(),
      expireAt: Timestamp.fromMillis(Date.now() + DAY_MS),
    });
  },

  confirmReport: async (id) => {
    const user = await ensureUser();
    await updateDoc(doc(db, 'reports', id), { confirmedBy: arrayUnion(user.uid) });
  },

  listLive: async (route) => {
    await ensureUser();
    const since = Timestamp.fromMillis(Date.now() - LIVE_TTL_MS);
    const snap = await getDocs(query(collection(db, 'live'), where('updatedAt', '>', since), orderBy('updatedAt', 'desc'), limit(100)));
    const now = Date.now() / 1000;
    let buses = snap.docs.map((d) => {
      const b = d.data();
      const t = secs(b.updatedAt);
      return { nickname: b.nickname, route: b.route, heading: b.heading, current_stop: b.current_stop,
        next_stop: b.next_stop, lat: b.lat ?? null, lng: b.lng ?? null, updated_at: t, age_secs: Math.round(now - t) };
    });
    if (route) buses = buses.filter((b) => b.route === route);
    return { count: buses.length, buses, server_time: now };
  },

  shareLive: async (data) => {
    const user = await ensureUser();
    await setDoc(doc(db, 'live', user.uid), {
      uid: user.uid, nickname: nick(), route: clean(data.route, 10), heading: clean(data.heading, 60),
      current_stop: clean(data.current_stop, 60), next_stop: clean(data.next_stop, 60),
      lat: data.lat ?? null, lng: data.lng ?? null, updatedAt: serverTimestamp(),
      expireAt: Timestamp.fromMillis(Date.now() + 60 * 60 * 1000),
    });
  },

  stopLive: async () => {
    const user = await ensureUser();
    await deleteDoc(doc(db, 'live', user.uid));
  },

  listPosts: async (board) => {
    await ensureUser();
    const snap = await getDocs(query(collection(db, 'posts'), where('board', '==', board || 'general'), limit(200)));
    const all = snap.docs.map((d) => {
      const p = d.data();
      return { id: d.id, nickname: p.nickname, board: p.board, body: p.body, parent_id: p.parentId || null, created_at: secs(p.createdAt) };
    });
    const replies = all.filter((p) => p.parent_id).sort((a, b) => a.created_at - b.created_at);
    const posts = all.filter((p) => !p.parent_id).sort((a, b) => b.created_at - a.created_at).slice(0, 50)
      .map((p) => ({ ...p, replies: replies.filter((r) => r.parent_id === p.id) }));
    return { count: posts.length, posts, server_time: Date.now() / 1000 };
  },

  createPost: async (board, body, parent_id = null) => {
    const user = await ensureUser();
    throttle('post_times', 60 * 1000, 5);
    await addDoc(collection(db, 'posts'), {
      uid: user.uid, nickname: nick(), board, body: String(body).trim().slice(0, 500),
      parentId: parent_id, createdAt: serverTimestamp(),
    });
  },
};

export function timeAgo(epochSecs, serverNow) {
  const s = Math.max(0, Math.round((serverNow || Date.now() / 1000) - epochSecs));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
