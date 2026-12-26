# Deploy: Firebase Hosting (web link) + Firebase (community)

Simplest path (project `mybrts`), from the repo root:
```bash
cd frontend && npm install && npm run build && cd ..
npx firebase-tools login
npx firebase-tools deploy --only hosting,firestore:rules
```
The site is then at https://mybrts.web.app . Cloudflare Pages (below) is an alternative host.


The timetable is bundled in the app and works offline. Only the Community tab and
"Share bus" use Firebase (Firestore + anonymous sign-in). The Python backend in
`backend/` is no longer needed for the app.

## 1. Firebase (about 5 min)
1. https://console.firebase.google.com -> Add project.
2. Build -> **Authentication** -> Get started -> Sign-in method -> enable **Anonymous**.
3. Build -> **Firestore Database** -> Create database (production mode, any region near you).
4. Firestore -> **Rules** tab -> paste the contents of `firebase/firestore.rules` -> Publish.
5. Project settings (gear) -> General -> Your apps -> **Web** (`</>`) -> register. Copy the config values.
6. (Optional, auto-cleanup) Firestore -> TTL -> add policy: collection group `reports`, field `expireAt`;
   and again for `live`, field `expireAt`.
7. Authentication -> Settings -> Authorized domains -> add your Cloudflare Pages domain once you have it.

## 2. Cloudflare Pages (about 5 min)
1. https://dash.cloudflare.com -> Workers & Pages -> Create -> Pages -> Connect to Git -> pick this repo and branch.
2. Build settings:
   - Root directory: `frontend`
   - Build command: `npm install && npm run build`
   - Build output directory: `dist`
3. Environment variables (Production), from the Firebase config in step 1.5:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
   (Node version comes from `frontend/.node-version`.)
4. Save and Deploy. You get `https://<name>.pages.dev`.

## 3. Install on iPhone
Open the `pages.dev` URL in **Safari** -> Share -> **Add to Home Screen**.

## Android APK
GitHub Actions builds `app-debug.apk` on every push (Actions tab -> artifact).
For community features in the APK, add the same six values as repository **variables**
(Settings -> Secrets and variables -> Actions -> Variables).

## Local dev
Copy `frontend/.env.example` to `frontend/.env.local`, fill it in, then `npm run dev`.
