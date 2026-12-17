import React, { useState, useEffect, useCallback } from 'react';
import { ALL_STATIONS } from '../components/StationPickerModal';
import { getStationDisplayName } from '../utils/translations';
import { api, getApiBase, setApiBase, getNickname, setNickname, timeAgo } from '../lib/api';

const ROUTES = ['101', '102', '105', '201', '202', '203', '204', '205', 'F-01'];

const REPORT_TYPES = [
  { id: 'late', icon: '⏰', en: 'Bus late', hi: 'बस देर से', cg: 'बस लेट हे' },
  { id: 'crowded', icon: '👥', en: 'Crowded', hi: 'भीड़', cg: 'भीड़ हे' },
  { id: 'ontime', icon: '✅', en: 'On time', hi: 'समय पर', cg: 'टाइम म' },
  { id: 'skipped', icon: '⏭️', en: 'Skipped stop', hi: 'स्टॉप छोड़ा', cg: 'स्टॉप छोड़िस' },
  { id: 'breakdown', icon: '🛠️', en: 'Breakdown', hi: 'खराबी', cg: 'खराब होगे' },
  { id: 'ac', icon: '🥵', en: 'AC not working', hi: 'AC बंद', cg: 'AC बंद' },
  { id: 'unsafe', icon: '⚠️', en: 'Feels unsafe', hi: 'असुरक्षित', cg: 'डर लागत हे' },
  { id: 'clean', icon: '✨', en: 'Clean & good', hi: 'साफ़ और अच्छा', cg: 'साफ अऊ बढ़िया' },
];
const typeInfo = (id) => REPORT_TYPES.find((r) => r.id === id) || { icon: '📢', en: id };

const BOARDS = [
  { id: 'general', en: 'General', hi: 'सामान्य', cg: 'सामान्य' },
  { id: 'lostfound', en: 'Lost & Found', hi: 'खोया-पाया', cg: 'गंवाय-पाय' },
  { id: 'safety', en: 'Safety', hi: 'सुरक्षा', cg: 'सुरक्षा' },
];

const L = (lang, en, hi, cg) => (lang === 'hi' ? hi : lang === 'cg' ? cg : en);
const inputCls = 'w-full bg-[#0D1117] border border-[#30363D] rounded-xl px-2.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#00F5D4]';

export default function Community({ lang = 'en' }) {
  const [tab, setTab] = useState('live'); // live | reports | board
  const [showSettings, setShowSettings] = useState(() => !getApiBase());
  const [serverUrl, setServerUrl] = useState(getApiBase());
  const [nick, setNick] = useState(getNickname());
  const [status, setStatus] = useState(null); // {ok, msg}
  const [toast, setToast] = useState(null);

  const [live, setLive] = useState({ buses: [], server_time: 0 });
  const [reports, setReports] = useState({ reports: [], server_time: 0 });
  const [posts, setPosts] = useState({ posts: [], server_time: 0 });
  const [board, setBoard] = useState('general');
  const [routeFilter, setRouteFilter] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // New report form
  const [rType, setRType] = useState('late');
  const [rRoute, setRRoute] = useState('201');
  const [rStop, setRStop] = useState('Railway Station');
  const [rNote, setRNote] = useState('');

  // New post / replies
  const [postBody, setPostBody] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [replyBody, setReplyBody] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const refresh = useCallback(async () => {
    if (!getApiBase()) return;
    setLoading(true);
    try {
      if (tab === 'live') setLive(await api.listLive(routeFilter || undefined));
      else if (tab === 'reports') setReports(await api.listReports({ route: routeFilter || undefined }));
      else setPosts(await api.listPosts(board));
      setError(null);
    } catch (e) {
      setError(e.message || 'Could not reach server');
    } finally {
      setLoading(false);
    }
  }, [tab, board, routeFilter]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 15000);
    return () => clearInterval(id);
  }, [refresh]);

  const saveSettings = async () => {
    setApiBase(serverUrl);
    setNickname(nick);
    try {
      const h = await api.health();
      setStatus({ ok: true, msg: `Connected · ${h.total_trips ?? '?'} trips on server` });
      setShowSettings(false);
      refresh();
    } catch (e) {
      setStatus({ ok: false, msg: e.message || 'Could not connect' });
    }
  };

  const submitReport = async () => {
    try {
      await api.createReport({ type: rType, route: rRoute, stop: rStop, note: rNote.trim() || null });
      setRNote('');
      showToast(L(lang, 'Report posted. Thanks!', 'रिपोर्ट भेजी गई। धन्यवाद!', 'रिपोर्ट भेज देहेन। धन्यवाद!'));
      refresh();
    } catch (e) {
      showToast(e.message);
    }
  };

  const confirm = async (id) => {
    try {
      await api.confirmReport(id);
      refresh();
    } catch (e) {
      showToast(e.message);
    }
  };

  const submitPost = async (parentId = null) => {
    const text = (parentId ? replyBody : postBody).trim();
    if (!text) return;
    try {
      await api.createPost(board, text, parentId);
      if (parentId) {
        setReplyBody('');
        setReplyTo(null);
      } else setPostBody('');
      refresh();
    } catch (e) {
      showToast(e.message);
    }
  };

  const renderTab = (id, label) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${tab === id ? 'bg-[#00F5D4] text-[#0D1117]' : 'text-gray-400 hover:text-white'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="max-w-md mx-auto w-full px-4 pb-28 pt-2">
      {toast && (
        <div className="fixed top-20 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
          <div className="bg-[#00F5D4] text-[#0D1117] px-5 py-2.5 rounded-full shadow-[0_4px_20px_rgba(0,245,212,0.5)] text-xs font-black">{toast}</div>
        </div>
      )}

      {/* Header */}
      <div className="glass-card rounded-2xl p-4 mb-4 flex items-center justify-between border-t border-t-[#00F5D4]/40 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00F5D4]/10 border border-[#00F5D4]/30 flex items-center justify-center text-xl">🤝</div>
          <div>
            <h2 className="text-base font-black text-white">{L(lang, 'Rider Community', 'यात्री समुदाय', 'सवारी समाज')}</h2>
            <p className="text-[10px] text-gray-400">
              {L(lang, 'Live buses & reports from fellow riders', 'साथी यात्रियों से लाइव बसें और रिपोर्ट', 'संगी सवारी मन ले लाइव बस अऊ रिपोर्ट')}
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowSettings((s) => !s)}
          className="px-3 py-2 rounded-xl bg-[#161B22] border border-[#30363D] text-xs font-bold text-gray-300 hover:text-white"
          aria-label="Community settings"
        >
          ⚙️
        </button>
      </div>

      {/* Settings */}
      {showSettings && (
        <div className="glass-card rounded-3xl p-4 mb-4 border border-[#30363D] space-y-3">
          <div>
            <label className="text-[10px] font-bold text-gray-400 block mb-1">{L(lang, 'Your nickname (optional)', 'आपका उपनाम (वैकल्पिक)', 'तोर नाव (मन होय त)')}</label>
            <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={30} placeholder="Anonymous rider" className={inputCls} />
          </div>
          <div>
            <label className="text-[10px] font-bold text-gray-400 block mb-1">{L(lang, 'Community server URL', 'सर्वर URL', 'सर्वर URL')}</label>
            <input value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} placeholder="https://your-backend.example.com" className={`${inputCls} font-mono`} autoCapitalize="off" autoCorrect="off" />
          </div>
          <button onClick={saveSettings} className="w-full py-2.5 rounded-xl bg-[#00F5D4] text-[#0D1117] text-xs font-black active:scale-95">
            {L(lang, 'Save & connect', 'सेव करें और जोड़ें', 'सेव कर अऊ जोड़')}
          </button>
          {status && <p className={`text-[11px] font-bold ${status.ok ? 'text-[#00E676]' : 'text-[#FF2A54]'}`}>{status.msg}</p>}
        </div>
      )}

      {/* Tabs */}
      <div className="glass-card rounded-2xl p-1 mb-3 flex gap-1 border border-[#30363D]">
        {renderTab("live", `🚌 ${L(lang, 'Live Buses', 'लाइव बसें', 'लाइव बस')}`)}
        {renderTab("reports", `📢 ${L(lang, 'Reports', 'रिपोर्ट', 'रिपोर्ट')}`)}
        {renderTab("board", `💬 ${L(lang, 'Board', 'चर्चा', 'गोठ-बात')}`)}
      </div>

      {/* Route filter (live + reports) */}
      {tab !== 'board' && (
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2 scrollbar-none">
          {['', ...ROUTES].map((r) => (
            <button
              key={r || 'all'}
              onClick={() => setRouteFilter(r)}
              className={`px-3 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap border ${routeFilter === r ? 'bg-[#00F5D4]/15 border-[#00F5D4] text-[#00F5D4]' : 'bg-[#161B22] border-[#30363D] text-gray-400'}`}
            >
              {r ? `BRT ${r}` : L(lang, 'All routes', 'सभी रूट', 'जम्मो रूट')}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl p-3 mb-3 bg-[#FF2A54]/10 border border-[#FF2A54]/40 text-[11px] text-[#FF2A54] font-bold">
          {error}
        </div>
      )}

      {/* LIVE BUSES */}
      {tab === 'live' && (
        <div className="space-y-2">
          <p className="text-[10px] text-gray-500 px-1">
            {L(lang, 'Riders on a bus can share it from the "On Bus" tab.', '"बस में" टैब से अपनी बस साझा करें।', '"बस म" टैब ले अपन बस साझा करव।')}
          </p>
          {live.buses.length === 0 && !error && (
            <div className="glass-card rounded-2xl p-6 text-center text-xs text-gray-400 border border-[#30363D]">
              {loading ? '…' : L(lang, 'No buses being shared right now.', 'अभी कोई बस साझा नहीं हो रही।', 'अभी कोनो बस साझा नइ होवत हे।')}
            </div>
          )}
          {live.buses.map((b, i) => (
            <div key={i} className="glass-card rounded-2xl p-3 border-l-4 border-l-[#00E676] flex items-center justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#00E676] animate-ping" />
                  <span className="text-sm font-black text-white truncate">
                    {b.current_stop ? getStationDisplayName(b.current_stop, lang) : L(lang, 'On the way', 'रास्ते में', 'रस्ता म')}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400 mt-0.5 truncate">
                  {b.next_stop && <>→ {getStationDisplayName(b.next_stop, lang)} · </>}
                  {b.heading && <>{L(lang, 'towards', 'की ओर', 'कोती')} {b.heading} · </>}
                  {b.nickname || L(lang, 'a rider', 'एक यात्री', 'एक सवारी')}
                </p>
                {b.lat != null && (
                  <a
                    href={`https://www.google.com/maps?q=${b.lat},${b.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-[#00F5D4] font-bold"
                  >
                    📍 {L(lang, 'Open in Maps', 'मैप में खोलें', 'मैप म खोल')}
                  </a>
                )}
              </div>
              <div className="text-right flex-shrink-0 pl-2">
                <span className="inline-block px-2 py-0.5 rounded-lg bg-[#00F5D4]/15 border border-[#00F5D4]/50 text-[#00F5D4] text-[10px] font-black">
                  BRT {b.route || '?'}
                </span>
                <p className="text-[10px] text-gray-500 mt-1 font-mono">{timeAgo(b.updated_at, live.server_time)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-3">
          <div className="glass-card rounded-3xl p-4 border border-[#30363D]">
            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-2">
              {L(lang, 'Report what you see', 'जो दिखे वह बताएं', 'जो दिखय तेन बता')}
            </span>
            <div className="grid grid-cols-4 gap-1.5 mb-3">
              {REPORT_TYPES.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setRType(r.id)}
                  className={`flex flex-col items-center py-2 rounded-xl border text-[9px] font-bold leading-tight ${rType === r.id ? 'bg-[#00F5D4]/15 border-[#00F5D4] text-white' : 'bg-[#0D1117] border-[#30363D] text-gray-400'}`}
                >
                  <span className="text-base mb-0.5">{r.icon}</span>
                  {r[lang] || r.en}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <select value={rRoute} onChange={(e) => setRRoute(e.target.value)} className={inputCls}>
                {ROUTES.map((r) => <option key={r} value={r}>BRT {r}</option>)}
              </select>
              <select value={rStop} onChange={(e) => setRStop(e.target.value)} className={inputCls}>
                {ALL_STATIONS.map((s) => <option key={s.name} value={s.name}>{getStationDisplayName(s.name, lang)}</option>)}
              </select>
            </div>
            <input value={rNote} onChange={(e) => setRNote(e.target.value)} maxLength={200} placeholder={L(lang, 'Add a note (optional)', 'टिप्पणी (वैकल्पिक)', 'टिप्पणी (मन होय त)')} className={`${inputCls} mb-2 font-normal`} />
            <button onClick={submitReport} className="w-full py-2.5 rounded-xl bg-[#00F5D4] text-[#0D1117] text-xs font-black active:scale-95">
              {L(lang, 'Post report', 'रिपोर्ट भेजें', 'रिपोर्ट भेज')}
            </button>
          </div>

          {reports.reports.length === 0 && !error && (
            <div className="glass-card rounded-2xl p-6 text-center text-xs text-gray-400 border border-[#30363D]">
              {L(lang, 'No reports in the last hour.', 'पिछले एक घंटे में कोई रिपोर्ट नहीं।', 'पाछू एक घंटा म कोनो रिपोर्ट नइ।')}
            </div>
          )}
          {reports.reports.map((r) => {
            const ti = typeInfo(r.type);
            return (
              <div key={r.id} className="glass-card rounded-2xl p-3 border border-[#30363D] flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-black text-white">
                    {ti.icon} {ti[lang] || ti.en}
                  </p>
                  <p className="text-[10px] text-gray-400">
                    BRT {r.route || '?'} · {r.stop ? getStationDisplayName(r.stop, lang) : ''} · {timeAgo(r.created_at, reports.server_time)}
                  </p>
                  {r.note && <p className="text-xs text-gray-300 mt-1 break-words">“{r.note}”</p>}
                  <p className="text-[10px] text-gray-500 mt-0.5">— {r.nickname || L(lang, 'a rider', 'एक यात्री', 'एक सवारी')}</p>
                </div>
                <button
                  disabled={r.confirmed_by_me || r.mine}
                  onClick={() => confirm(r.id)}
                  className={`flex-shrink-0 px-2.5 py-1.5 rounded-xl text-[10px] font-black border ${r.confirmed_by_me || r.mine ? 'border-[#30363D] text-gray-500' : 'border-[#00E676]/60 text-[#00E676] active:scale-95'}`}
                >
                  👍 {r.confirms}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* BOARD */}
      {tab === 'board' && (
        <div className="space-y-3">
          <div className="flex gap-1.5">
            {BOARDS.map((b) => (
              <button
                key={b.id}
                onClick={() => setBoard(b.id)}
                className={`flex-1 px-2 py-1.5 rounded-lg text-[10px] font-bold border ${board === b.id ? 'bg-[#00F5D4]/15 border-[#00F5D4] text-[#00F5D4]' : 'bg-[#161B22] border-[#30363D] text-gray-400'}`}
              >
                {b[lang] || b.en}
              </button>
            ))}
          </div>

          <div className="glass-card rounded-3xl p-3 border border-[#30363D]">
            <textarea
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder={L(lang, 'Share something with riders…', 'यात्रियों से कुछ साझा करें…', 'सवारी मन ले कुछु साझा करव…')}
              className={`${inputCls} font-normal resize-none mb-2`}
            />
            <button onClick={() => submitPost()} className="w-full py-2 rounded-xl bg-[#00F5D4] text-[#0D1117] text-xs font-black active:scale-95">
              {L(lang, 'Post', 'पोस्ट करें', 'पोस्ट कर')}
            </button>
          </div>

          {posts.posts.length === 0 && !error && (
            <div className="glass-card rounded-2xl p-6 text-center text-xs text-gray-400 border border-[#30363D]">
              {L(lang, 'No posts yet. Start the conversation!', 'अभी कोई पोस्ट नहीं।', 'अभी कोनो पोस्ट नइ।')}
            </div>
          )}
          {posts.posts.map((p) => (
            <div key={p.id} className="glass-card rounded-2xl p-3 border border-[#30363D]">
              <p className="text-xs text-white whitespace-pre-wrap break-words">{p.body}</p>
              <div className="flex justify-between items-center mt-1.5">
                <span className="text-[10px] text-gray-500">
                  {p.nickname || L(lang, 'a rider', 'एक यात्री', 'एक सवारी')} · {timeAgo(p.created_at, posts.server_time)}
                </span>
                <button onClick={() => setReplyTo(replyTo === p.id ? null : p.id)} className="text-[10px] font-bold text-[#00F5D4]">
                  ↩ {L(lang, 'Reply', 'जवाब', 'जवाब')} {p.replies.length > 0 && `(${p.replies.length})`}
                </button>
              </div>
              {p.replies.length > 0 && (
                <div className="mt-2 pl-3 border-l-2 border-[#30363D] space-y-1.5">
                  {p.replies.map((r) => (
                    <div key={r.id}>
                      <p className="text-[11px] text-gray-200 whitespace-pre-wrap break-words">{r.body}</p>
                      <span className="text-[9px] text-gray-500">{r.nickname || L(lang, 'a rider', 'एक यात्री', 'एक सवारी')} · {timeAgo(r.created_at, posts.server_time)}</span>
                    </div>
                  ))}
                </div>
              )}
              {replyTo === p.id && (
                <div className="flex gap-1.5 mt-2">
                  <input value={replyBody} onChange={(e) => setReplyBody(e.target.value)} maxLength={500} className={`${inputCls} font-normal`} placeholder="…" />
                  <button onClick={() => submitPost(p.id)} className="px-3 rounded-xl bg-[#00F5D4] text-[#0D1117] text-xs font-black">➤</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
