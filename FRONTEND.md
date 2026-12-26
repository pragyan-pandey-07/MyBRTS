# Frontend guide

Mobile-first React app for Raipur / Nava Raipur BRTS: timetables, trip finder,
on-bus position estimate, SOS, and a rider community. Ships as an Android app
(Capacitor) and as an installable web app (PWA, e.g. iPhone "Add to Home Screen").

## Stack
- React 19, Vite 8, Tailwind 3, `lucide-react`. JSX, no TypeScript.
- Capacitor (Android project in `frontend/android`).
- Firebase (Firestore + anonymous auth) for the Community tab.
- Node 22+ for the app. The `npx cap ...` commands need Node 24+.

## Run (from `frontend/`)
```bash
npm install && npm run dev      # http://localhost:5173
npm run build                   # output in dist/
npm run lint                    # oxlint
```
### Open it on your phone (same Wi-Fi)
`npm run dev` listens on the network. Use the **Network** address it prints
(for example `http://192.168.1.20:5173`) in the phone's browser. For a production-like
check use `npm run build && npm run preview` (port 4173). Notes: location and the
siren may be restricted because the address is not https, and the computer's
firewall must allow incoming connections.

Copy `.env.example` to `.env.local` and fill in the six `VITE_FIREBASE_*` values
to enable Community. Without them the rest of the app works and Community shows
"not set up".

## Structure (`frontend/src/`)
- `App.jsx`: no URL routing. State `view` (`linear` | `onboard` | `schedule` |
  `community`) and `sheet` (`fare` | null). Also holds language, theme, the
  Android back button and system-bar style.
- `pages/`
  - `LiveTracking`: pick two stations, see matching departures.
  - `OnboardMode`: estimates bus position from the timetable; SOS and "Share bus".
  - `ScheduleView`: full timetable.
  - `Community`: live buses, reports, discussion boards.
- `components/`: Header, BottomNav, BottomSheet (fare), StationPickerModal,
  SOSModal (offline siren, emergency numbers), ThemeSelectorModal.
- `data/schedules.json`: timetable, bundled at build time (194 trips, works
  offline, only changes on rebuild).
- `lib/`: `firebase.js`, `api.js` (community backend), `geo.js` (location).
- `utils/translations.js`: strings and station names (en / hi / cg).
- Unused leftovers: `pages/Dashboard.jsx`, `pages/Schedule.jsx`,
  `components/StationSelect.jsx`, `App.css`.

## Gotchas
- **Theming:** 4 colour themes x dark/light via CSS variables on `<html>`
  (`index.css`). Many components use hard-coded hex colours in Tailwind classes;
  light mode works only through overrides in `index.css`. New colours need the
  same treatment.
- **Languages:** add text in all three (en, hi, cg). Use `t('key', lang)` or
  follow the existing inline `lang === 'hi' ? ... : ...` pattern.
- **Phone screen edges:** use `--sat` (top) and `--sab` (bottom) CSS variables so
  content clears the status bar and gesture bar. Header and bottom nav already do.
- **Community rules:** Firestore only allows what `firebase/firestore.rules`
  permits. Change rules and code together, and test rules in the emulator.
- Timetable data is regenerated from the PDF by scripts in `backend/`
  (see README). The Python backend is not used by the app.

## Android
```bash
npm run build && npx cap sync android
```
Run after any web change that should go into the app. GitHub Actions builds a
debug APK on every push (Actions tab -> artifact). For Community in the APK, add
the six `VITE_FIREBASE_*` values as repository variables.

## Demo data
```bash
cd frontend && npm run seed
```
Loads sample reports (with confirmations), live buses and board posts into Firestore.
Reports show for 1 hour and live buses for 3 minutes, so run it just before a demo.
Board posts use fixed ids, so re-running never duplicates them. Flags: `--no-posts`, `--posts-only`.

## Not done yet
- Firebase project not created / configured.
- No moderation (flag/report) for posts.
- "Share bus" only updates while the app is open on screen.
