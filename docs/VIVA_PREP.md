# Tatpar BRT - Viva Preparation Sheet

## 1. One-minute pitch
**Tatpar BRT** is a mobile-first app for riders of the Raipur - Nava Raipur BRTS (Bus Rapid Transit)
corridor. It works offline for timetables and trip planning, estimates where your bus is, has an
emergency SOS screen, and adds a **rider community** (live bus sharing, crowd reports, discussion
boards). It runs as an **Android app (APK)** and as a **web app** that can be added to an iPhone home screen.

**Problem:** the official BRTS timetable exists only as a PDF; there is no live bus tracking and no way
for riders to warn each other about delays, crowding or safety.
**Users:** daily commuters, students (e.g. HNLU, IIIT), government employees, visitors/tourists.

## 2. Features (user workflows)
1. **Live / Trip finder** - choose From and To station and Weekday/Weekend; see every matching bus with
   departure, arrival, duration and stops. Station picker has search and categories (Hubs, Govt, Colleges, Tourism, Sectors).
2. **On Bus mode** - you say where you boarded and when the bus left; the app estimates the current stop,
   next stop, minutes to next stop and journey progress. Buttons +5 / -5 minutes correct for traffic.
3. **SOS** - loud offline siren, one-tap call links (112 police, 1091 women helpline, 108 ambulance,
   BRTS control room), and a WhatsApp message with route, start stop and current stop.
4. **Schedule** - full official timetable: Weekday/Weekend, Up/Down direction, route filter.
5. **Fare** - tariff table bottom sheet.
6. **Community** - (a) Live Buses: riders share their bus; others see it. (b) Reports: Late, Crowded, On time,
   Skipped stop, Breakdown, AC not working, Feels unsafe, Clean and good; others tap "confirm".
   (c) Boards: General, Lost & Found, Safety, with replies.
7. **Extras** - 3 languages (English, Hindi, Chhattisgarhi), 4 colour themes x dark/light, Android back-button handling.

Numbers: **194 trips**, **21 stations**, routes **101, 102, 105** (HNLU to Railway Station), **201-205**
(Railway Station to HNLU), **F-01** (feeder Nawagaon - North Block).

## 3. Architecture
```
Phone / browser
 +- React app (UI, trip finder, on-bus estimate, SOS)   <- timetable JSON bundled inside (works offline)
 +- Firebase Authentication (anonymous)                  <- identifies each device
 +- Cloud Firestore (reports, live, posts)               <- community data, protected by security rules
Android: same web app wrapped by Capacitor (a native WebView container) -> APK
Web: static files on Firebase Hosting / Cloudflare Pages -> "Add to Home Screen" (PWA)
```
Two kinds of data: **static** (timetable, bundled, offline) and **dynamic** (community, online only).

## 4. Technology and why
| Tech | Used for | Why |
|---|---|---|
| React 19 | UI components and state | Component model, large ecosystem |
| Vite 8 | Dev server and build | Very fast builds |
| Tailwind CSS 3 | Styling | Fast, consistent, mobile-first utility classes |
| Capacitor 9 | Package web app as Android APK | Reuse the same code; access GPS and back button |
| Firebase Auth + Firestore | Community backend | No server to run, realtime-capable, free tier, built-in security rules |
| Firebase Hosting / Cloudflare Pages | Web hosting | Free HTTPS static hosting |
| GitHub Actions | Builds the APK automatically on every push | Repeatable builds |
| Python FastAPI | REST API for the timetable (and an older SQLite community API) | Built early; **the app does not call it** |
| pypdf (Python) | Extract timetable from the official PDF | Data pipeline |

## 5. Data and database
- **Timetable source:** official PDF -> `dump_items.py` extracts positioned text -> `generate_schedules.py`
  maps times onto stop templates -> writes `schedules.json` (backend and frontend copies stay identical).
- **Trip record:** id, service_type (weekday/weekend), route_number, direction, origin, destination,
  departure_time, arrival_time, duration_mins, stops[{stop_name, time}].
- **Firestore collections:**
  - `reports`: uid, nickname, type, route, stop, note, confirmedBy[uids], createdAt, expireAt
  - `live`: document id = uid; nickname, route, heading, current_stop, next_stop, lat, lng, updatedAt, expireAt
  - `posts`: uid, nickname, board, body, parentId (replies), createdAt
- **ER diagram:** `docs/er-diagram.png`. Firestore is a NoSQL document database, so it is a logical model;
  REPORT_CONFIRMATION is stored as the `confirmedBy` array.
- **Expiry:** reports shown for 1 hour, live buses vanish 3 minutes after the last update; `expireAt`
  fields allow Firestore TTL auto-deletion.

## 6. How the key parts work (algorithms)
- **Trip finder:** for each trip of the chosen day type, find the From stop, then a later To stop in the
  same trip's stop list (order matters = right direction). Duration = arrival - departure (+1440 min if
  it crosses midnight). Results sorted by departure minutes.
- **Time handling:** "07:15 AM" strings are converted to minutes since midnight (12 AM = 0, PM adds 12 h).
- **On-bus estimate:** elapsed = now - departure time + manual offset. Current stop = last stop whose
  scheduled offset <= elapsed. Next stop and minutes-to-next from the following stop's offset. Progress % =
  elapsed / total trip duration. It is a **timetable-based estimate, not GPS**.
- **SOS siren:** Web Audio API sawtooth oscillator alternating 960 Hz and 770 Hz every 350 ms - works fully offline.
- **Share bus:** every 20 seconds the app writes your bus (route, current/next stop, optional GPS) to
  `live/{your uid}`. Others poll every 15 seconds and see buses updated in the last 3 minutes.
- **Confirm report:** adds your uid to the report's `confirmedBy` list (once per person); the count is the list size.
- **Posts and replies:** one `posts` collection; a reply has `parentId` pointing to its parent.

## 7. Authentication, authorization and validation
- **Authentication:** Firebase **anonymous** sign-in - no login screen; each install gets a stable uid.
- **Authorization = Firestore security rules** (`firebase/firestore.rules`):
  - only signed-in users can read;
  - you can only create content with **your own uid**;
  - report type must be one of 8 allowed values, board one of 3;
  - text length limits (note 200, post 500, nickname 30, stop/route short);
  - timestamps must equal the **server time**; reports start with zero confirmations;
  - confirming = add exactly your own uid, once; reports and posts cannot be edited or deleted;
  - you can only write or delete your own live-bus document.
- **Client-side checks:** input max lengths, empty-post check, throttle (5 reports per 5 min, 5 posts per minute).
- **Privacy:** location sharing is optional and only while you tap "Share bus"; nickname is optional.

## 8. Testing and deployment
- **Rules tested** in the Firebase emulator: 20 automated checks, all pass (found and fixed a real hole:
  a user could add fake IDs to a report's confirmations).
- **End-to-end tested** in a browser against the live Firebase project: posted a report, a board message and
  a shared bus, and verified them in Firestore. Layout checked at the Samsung S25 screen size.
- **Not done:** unit tests for the React code; testing on many real devices.
- **Deployment:** GitHub Actions builds a debug APK on each push; website on Firebase Hosting / Cloudflare Pages.
- **Android app id:** `in.tatpar.brt`, minimum Android 8 (API 26).

## 9. Limitations and future work (say these honestly)
- Bus position is an **estimate**; real GPS tracking needs a device on each bus or enough rider sharing.
- "Share bus" only updates while the app is open (no background tracking yet).
- Posting limits are client-side only (can be bypassed); a real fix is Firebase App Check or server-side limits.
- No moderation (no flag/report for abusive posts), no admin screen.
- Anonymous identity resets if app data is cleared; no user accounts or reputation yet.
- Timetable is static: updating it means re-running the PDF pipeline and rebuilding the app.
- Debug APK only (not a signed Play Store release); iPhone uses the web version, not a native app.
- Future: push notifications, destination alarm with real GPS, nearest-stop using coordinates, moderation, reputation points.

## 10. Likely viva questions - short answers
1. **Why a hybrid app (Capacitor) and not native?** One codebase for Android and web; faster to build; the app is mostly UI and lists, no heavy native features.
2. **Why Firebase and not your own backend?** No servers to run or secure, free tier, built-in auth and security rules, quick to build. We did also build a FastAPI backend, but the app uses Firebase.
3. **Then what is the Python backend for?** It exposes the timetable as a REST API (`/api/schedules`, `/stops`, `/routes`, `/search`) and was our first community implementation; the app does not call it. Be upfront about this.
4. **Why does it work offline?** The timetable JSON is bundled into the app at build time, and a service worker caches the web app.
5. **SQL or NoSQL? Why?** NoSQL (Firestore): flexible documents, realtime-friendly, no schema migrations; data is simple and not heavily relational.
6. **How do you stop people editing others' data?** Firestore security rules check the signed-in uid on every write; edits and deletes are blocked.
7. **Is the API key in the code a security problem?** No. Firebase web config is public by design; protection comes from the security rules and authentication.
8. **How do you handle spam/abuse?** Rules limit field sizes and types, one confirmation per person, throttling in the client. Moderation and App Check are future work.
9. **How accurate is the live position?** It is a timetable estimate unless riders share GPS; riders can correct it by +/-5 minutes.
10. **How do you handle trips past midnight?** If arrival is earlier than departure, 1440 minutes (24 h) are added.
11. **How is the timetable data obtained?** Extracted from the official PDF with a Python script, then mapped to stop templates.
12. **How does multi-language work?** A translations dictionary for English, Hindi and Chhattisgarhi; every label goes through `t(key, lang)`, and station names have translations too.
13. **How are themes done?** CSS variables set on the HTML element for 4 palettes x dark/light, switched at runtime and saved in localStorage.
14. **What is a PWA?** A website that can be installed to the home screen with an icon, full-screen, and offline caching (manifest + service worker).
15. **What is anonymous authentication?** Firebase creates a real but nameless user automatically, so we can enforce per-user rules without asking people to register.
16. **What is the main security rule idea?** "You can only write as yourself, with valid data, and you cannot change or delete what others wrote."
17. **How would it scale?** Firestore scales automatically; we limit reads (polling every 15 s, 100 items) and expire old data. Costs would need monitoring at large scale.
18. **What is Capacitor doing exactly?** It embeds the built web app in an Android WebView and gives JavaScript access to device features (GPS, back button, status bar).
19. **How did you test?** Rules in the Firebase emulator (20 checks), browser end-to-end runs against the live database, layout at phone size. No React unit tests yet.
20. **What would you add next?** Real GPS tracking, notifications, moderation, accounts and reputation, nearest-stop using coordinates.
21. **What did you build yourself vs use from libraries/AI?** Be honest and specific: libraries (React, Firebase, Capacitor, Tailwind); AI assistance (Claude) generated and refined much of the code; each member must be able to explain their own part.

## 11. Each member should be able to explain
- Frontend: view switching, state, trip-finder and on-bus functions, theming, translations.
- Data: PDF pipeline, JSON structure, Firestore collections, ER diagram.
- Backend/security: Firebase setup, anonymous auth, security rules, what the FastAPI service does.
- Build/deploy: Capacitor, GitHub Actions APK, hosting, PWA.

## 12. Quick facts
- Repo: github.com/pragyan-pandey-07/MyBRTS (work on branch `claude/admiring-rubin-heofoq`)
- Firebase project id: `mybrts` | Android app id: `in.tatpar.brt`
- Docs in repo: FRONTEND.md, BACKEND.md, DEPLOY.md, docs/er-diagram.png
