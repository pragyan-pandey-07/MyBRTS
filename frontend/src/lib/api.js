// Community API client. The timetable stays bundled; only community features use the network.
const DEFAULT_API = import.meta.env.VITE_API_URL || '';

export function getApiBase() {
  return (localStorage.getItem('api_url') || DEFAULT_API).replace(/\/+$/, '');
}

export function setApiBase(url) {
  localStorage.setItem('api_url', (url || '').trim());
}

export function getDeviceId() {
  let id = localStorage.getItem('device_id');
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    localStorage.setItem('device_id', id);
  }
  return id;
}

export function getNickname() {
  return localStorage.getItem('nickname') || '';
}

export function setNickname(name) {
  localStorage.setItem('nickname', (name || '').trim().slice(0, 30));
}

async function request(path, { method = 'GET', body, params } = {}) {
  const base = getApiBase();
  if (!base) throw new Error('No server set. Add the server URL in Community → Settings.');
  const url = new URL(base + path);
  if (params) Object.entries(params).forEach(([k, v]) => v != null && v !== '' && url.searchParams.set(k, v));
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : `Server error ${res.status}`);
  return data;
}

const who = () => ({ device_id: getDeviceId(), nickname: getNickname() || null });

export const api = {
  health: () => request('/'),
  listReports: (params = {}) => request('/api/community/reports', { params: { ...params, device_id: getDeviceId() } }),
  createReport: (r) => request('/api/community/reports', { method: 'POST', body: { ...who(), ...r } }),
  confirmReport: (id) => request(`/api/community/reports/${id}/confirm`, { method: 'POST', body: { device_id: getDeviceId() } }),
  listLive: (route) => request('/api/community/live', { params: { route } }),
  shareLive: (data) => request('/api/community/live', { method: 'POST', body: { ...who(), ...data } }),
  stopLive: () => request(`/api/community/live/${encodeURIComponent(getDeviceId())}`, { method: 'DELETE' }),
  listPosts: (board) => request('/api/community/posts', { params: { board } }),
  createPost: (board, body, parent_id = null) => request('/api/community/posts', { method: 'POST', body: { ...who(), board, body, parent_id } }),
};

export function timeAgo(epochSecs, serverNow) {
  const s = Math.max(0, Math.round((serverNow || Date.now() / 1000) - epochSecs));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
