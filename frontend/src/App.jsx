import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import LiveTracking from './pages/LiveTracking';
import ScheduleView from './pages/ScheduleView';
import OnboardMode from './pages/OnboardMode';
import Community from './pages/Community';
import { App as CapApp } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import BottomNav from './components/BottomNav';
import Header from './components/Header';
import BottomSheet from './components/BottomSheet';
import ThemeSelectorModal from './components/ThemeSelectorModal';

function App() {
  const [lang, setLang] = useState('en');
  const [sheet, setSheet] = useState(null); // 'fare' or null
  const [view, setView] = useState('linear'); // 'linear', 'onboard', 'schedule', or 'community'

  // Dark & Light Mode and Theme Palette State
  const [mode, setMode] = useState(() => localStorage.getItem('theme_mode') || 'dark');
  const [colorTheme, setColorTheme] = useState(() => localStorage.getItem('theme_color') || 'neon');
  const [isThemeOpen, setIsThemeOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', mode);
    document.documentElement.setAttribute('data-theme', `${colorTheme}-${mode}`);
    localStorage.setItem('theme_mode', mode);
    localStorage.setItem('theme_color', colorTheme);
    if (Capacitor.isNativePlatform()) {
      // DARK = light icons for dark backgrounds
      SystemBars.setStyle({ style: mode === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
    }
  }, [mode, colorTheme]);

  // Android hardware back button: close overlays, then go to the home tab, then exit.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener('backButton', () => {
      if (isThemeOpen) setIsThemeOpen(false);
      else if (sheet) setSheet(null);
      else if (view !== 'linear') setView('linear');
      else CapApp.exitApp();
    });
    return () => { handle.then(h => h.remove()); };
  }, [isThemeOpen, sheet, view]);

  return (
    <Router>
      <div className="antialiased min-h-screen relative text-slate-200" style={{ paddingTop: 'var(--sat)' }}>
        {/* Background decorative elements */}
        <div className="leaf-bg pointer-events-none">
          <svg className="absolute top-20 left-10 opacity-5 text-[#00E676]" width="80" height="80" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17 8C8 10 5.9 16 5.9 16C11 16 14 13 16 10L17 8Z"/><path d="M14.3 11.7C12.3 13.7 9 15 5.9 16C5.9 16 8 10 17 8C17 8 16 10 14.3 11.7Z"/>
          </svg>
          <svg className="absolute bottom-40 right-10 opacity-[0.03] text-[#00F5D4]" width="120" height="120" viewBox="0 0 24 24" fill="currentColor" style={{transform: 'rotate(45deg)'}}>
            <path d="M17 8C8 10 5.9 16 5.9 16C11 16 14 13 16 10L17 8Z"/><path d="M14.3 11.7C12.3 13.7 9 15 5.9 16C5.9 16 8 10 17 8C17 8 16 10 14.3 11.7Z"/>
          </svg>
        </div>

        <div className="status-scrim" />
        <Header
          lang={lang}
          setLang={setLang}
          mode={mode}
          setMode={setMode}
          onOpenTheme={() => setIsThemeOpen(true)}
        />
        
        <main style={{ paddingBottom: 'calc(var(--sab) + 1rem)' }}>
          {view === 'schedule' ? (
            <ScheduleView lang={lang} />
          ) : view === 'community' ? (
            <Community lang={lang} />
          ) : view === 'onboard' ? (
            <OnboardMode lang={lang} />
          ) : (
            <LiveTracking view={view} lang={lang} />
          )}
        </main>
        
        <BottomNav setSheet={setSheet} view={view} setView={setView} lang={lang} />
        
        <BottomSheet sheet={sheet} setSheet={setSheet} lang={lang} />

        <ThemeSelectorModal
          isOpen={isThemeOpen}
          onClose={() => setIsThemeOpen(false)}
          mode={mode}
          setMode={setMode}
          colorTheme={colorTheme}
          setColorTheme={setColorTheme}
          lang={lang}
        />
      </div>
    </Router>
  );
}

export default App;
