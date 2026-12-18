import React from 'react';
import { t } from '../utils/translations';

export default function BottomNav({ setSheet, view, setView, lang = 'en' }) {
  const isLive = view === 'linear';
  const isOnboard = view === 'onboard';
  const isSchedule = view === 'schedule';
  const isCommunity = view === 'community';

  return (
    <div className="nav-wrap fixed bottom-0 left-0 right-0 z-50 max-w-md mx-auto">
      <div className="nav-bar rounded-3xl p-1.5 flex justify-between items-center gap-1 shadow-[0_-6px_28px_rgba(0,0,0,0.45)] border border-[#30363D]">
        {/* 1. Live Tracking */}
        <button
          className={`flex-1 flex flex-col items-center justify-center min-h-[56px] py-1.5 px-0.5 rounded-2xl transition-all ${isLive ? 'nav-tab-active text-[#00F5D4]' : 'text-gray-400 hover:text-white'}`}
          onClick={() => { setView('linear'); setSheet(null); }}
        >
          <svg className={`w-6 h-6 mb-0.5 ${isLive ? 'drop-shadow-[0_0_8px_rgba(0,245,212,0.8)]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <span className="text-[11px] font-bold leading-none">{t('live', lang)}</span>
        </button>

        {/* 2. Onboard Live Bus Mode */}
        <button
          className={`flex-1 flex flex-col items-center justify-center min-h-[56px] py-1.5 px-0.5 rounded-2xl transition-all ${isOnboard ? 'nav-tab-active-red text-[#FF2A54]' : 'text-gray-400 hover:text-white'}`}
          onClick={() => { setView('onboard'); setSheet(null); }}
        >
          <div className="relative">
            <svg className={`w-6 h-6 mb-0.5 ${isOnboard ? 'drop-shadow-[0_0_8px_rgba(255,42,84,0.8)]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#FF2A54] animate-ping" />
          </div>
          <span className="text-[11px] font-bold leading-none">{t('onBus', lang)}</span>
        </button>

        {/* 3. Official Timetable Schedule */}
        <button
          className={`flex-1 flex flex-col items-center justify-center min-h-[56px] py-1.5 px-0.5 rounded-2xl transition-all ${isSchedule ? 'nav-tab-active text-[#00F5D4]' : 'text-gray-400 hover:text-white'}`}
          onClick={() => { setView('schedule'); setSheet(null); }}
        >
          <svg className={`w-6 h-6 mb-0.5 ${isSchedule ? 'drop-shadow-[0_0_8px_rgba(0,245,212,0.8)]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span className="text-[11px] font-bold leading-none">{t('schedule', lang)}</span>
        </button>

        {/* 4. Rider Community */}
        <button
          className={`flex-1 flex flex-col items-center justify-center min-h-[56px] py-1.5 px-0.5 rounded-2xl transition-all ${isCommunity ? 'nav-tab-active text-[#00F5D4]' : 'text-gray-400 hover:text-white'}`}
          onClick={() => { setView('community'); setSheet(null); }}
        >
          <svg className={`w-6 h-6 mb-0.5 ${isCommunity ? 'drop-shadow-[0_0_8px_rgba(0,245,212,0.8)]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span className="text-[11px] font-bold leading-none">{t('community', lang)}</span>
        </button>

        {/* 5. Official Fare Matrix */}
        <button
          className="flex-1 flex flex-col items-center py-2 px-1 text-gray-400 hover:text-[#00F5D4] rounded-xl transition-all"
          onClick={() => setSheet('fare')}
        >
          <svg className="w-6 h-6 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          <span className="text-[11px] font-bold leading-none">{t('fare', lang)}</span>
        </button>
      </div>
    </div>
  );
}
