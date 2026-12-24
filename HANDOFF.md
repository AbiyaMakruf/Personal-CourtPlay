# Project Handoff — CourtPlay

- **Last Updated:** 2026-12-24 14:41 +07:00
- **Last Device:** Remote Linux (Antigravity Devbox)
- **Active Branch:** `main`
- **GitHub Remote:** `https://github.com/AbiyaMakruf/Personal-CourtPlay.git` (strictly isolated from `Personal-MCPadel.git`)
- **Live Production URL:** `https://courtplay-nine.vercel.app`
- **Vercel Project:** `abiyamakruf/courtplay` (`prj_crLDIQLEa0djMGOOp7JkRuvoTAm6`, `ssoProtection` disabled for public access)
- **Vercel Blob Store:** `courtplay-blob` (`store_AmD3fr8h6udDfZS4`, region `sin1`, public)
- **Neon Postgres DB:** `courtplay-db` (`store_6SEZ0W7zN3pbOKKd`, region `sin1`, free_v3)

## Isolation Rules (CRITICAL)
- NEVER push to `Personal-MCPadel.git`.
- NEVER link to, deploy to, or share env vars / Neon DB / Blob store with the `mcpadel` Vercel project (`mcpadel.vercel.app` / `mcpadel.my.id`).
- CourtPlay uses its own **new** Vercel project (`courtplay`), **new** Neon Postgres DB, and **new** Vercel Blob store.

## Completed
- **Badminton Direct-Type Score Input (`src/components/ScoreboardModal.tsx`):**
  - Replaced `+` / `-` stepper buttons with direct typable numeric `<input>` fields (`inputMode="numeric"`, `pattern="[0-9]*"`) for both Badminton scoring modes: **Single Game Rally Point** (`points`) and **BWF Best of 3 Games** (`games_sets`).
  - Added smooth draft string input handling (select-on-focus, allows clearing while typing, clamps to `0..maxCap`, normalizes on blur, and syncs with Quick Win and Reset buttons) while leaving Padel scoring controls untouched.
  - Improved contrast on Side B quick-win buttons in dark/light mode (`text-[var(--gold)]` on `bg-[var(--gold-soft)]`).
  - Verified with `npm run build` (exit code `0`).
- **v2 — Public UX Cleanup, Badminton Module & Admin Dashboard:**
  - **Public UX & Minimal Navigation (`AppShell.tsx`, `profile/page.tsx`, `profile/stats/page.tsx`, `profile/documentation/page.tsx`):**
    - Simplified bottom nav to **Home (`/`)** & **Profile (`/profile`)** (+ **Admin (`/admin`)** shown strictly when `user.role === 'admin'`).
    - Removed **Storage Usage** (DB/Blob) from `/profile` and **Website Analytics** (`/api/visit`) from `/profile/stats`.
    - Added **Padel | Badminton** sport filter in `/profile/stats` and `All | Padel | Badminton` filter + sport badge in `/profile/documentation`.
    - Persisted profile display name edits directly to Postgres via `PATCH /api/auth/me`.
  - **Full Badminton Module (`page.tsx`, `badminton/page.tsx`, `MatchTypePicker.tsx`, `create-tournament/page.tsx`, `ScoreboardModal.tsx`, `tournament/[id]/page.tsx`, `live/[id]/page.tsx`, `LiveIntroOverlay.tsx`):**
    - Activated **Badminton** card on Sport Picker & Landing Page.
    - Created dedicated `/badminton` dashboard (`sport === 'badminton'`, separate sort/group storage keys).
    - Added 8 authentic Badminton formats (`Mabar Rotasi`, `Mabar Seimbang`, `Mixed Doubles Rotation`, `Doubles Round Robin`, `Singles Round Robin 1v1`, `King of the Court`, `Knockout`, `Group Stage + Knockout`).
    - Added 4 BWF/Mabar Rally Point scoring presets (`BWF 21 Best of 3` with Interval 11 / Deuce / Hard Cap 30, `Single Game 21`, `Mabar 30 Poin`, `Quick 15 Poin`) — NO tennis `15-30-40` scoring.
    - Default Badminton leaderboard sort set to `wins` (BWF standard).
    - Added sport badges & per-game score pills (`21-18 · 19-21 · 21-15`) across Host, Live view, and intro overlay.
  - **Admin Role, Security & Dashboard (`lib/auth.ts`, `lib/db.ts`, `api/admin/**`, `app/admin/page.tsx`):**
    - Added idempotent `role` (`user`|`admin`) & `is_active` columns on `users` with `ensureBootstrapAdmin()` driven by `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
    - Locked `/api/storage-stats`, `GET /api/visit`, and all `/api/admin/{overview,users,tournaments}` routes behind `requireAdmin()` (`401`/`403`).
    - Built mobile-first `/admin` dashboard with 4 tabs: `Overview` (KPIs + Neon/Blob storage meters), `Users` (full CRUD with self-delete/suspend guards), `Analytics` (website visits), and `Tournaments` (moderation).
- **v1 — Initial CourtPlay Transformation (Earlier Completed):**
- **Folder & Git Remote Migration:** Renamed local folder from `Personal-MCPadel` to `Personal-CourtPlay` and switched `origin` strictly to `https://github.com/AbiyaMakruf/Personal-CourtPlay.git`.
- **Brand Assets & PWA Icons:** Copied `logo_1.png` (`public/brand/logo-horizontal.png`), `logo_2.png` (`public/brand/logo-stacked.png`), `logo_3.png` (`public/brand/logo-mark.png`); generated square `#0C0C0C` PWA icons (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`); removed old `logo.jpeg`.
- **Design System (`src/app/globals.css`, `src/app/layout.tsx`, `src/app/manifest.ts`, `src/lib/storage.ts`):**
  - Implemented **Default Dark Mode** (`Blackout` `#0C0C0C`–`#575757` + `Lime Chartreuse` `#A3CE14` / `#D7F462` / `#F4FDCA`).
  - Derived accessible **Light Mode** (`#F7F9F4` / `#FFFFFF` + `#5F7D0E` / `#4C6311`) with crisp `#0C0C0C` text on Lime CTA buttons (`--cta-fg` / `--primary-fg`).
  - Migrated `localStorage` keys from `mcpadel_*` to `courtplay_*`.
- **Custom Multi-User Auth & DB Isolation (`src/lib/auth.ts`, `src/lib/db.ts`, `src/app/api/auth/**`, protected APIs):**
  - Node `crypto.scryptSync` password hashing + `timingSafeEqual`, DB-backed `sessions` + HTTP-only cookie `courtplay_session` (30 days), with warm-memory fallback when `DATABASE_URL` is unset.
  - Added `users`, `sessions`, and `user_id` / `sport` scoping on `tournaments`, `deleted_tournaments`, and `player_aliases`.
  - Protected all private APIs (`/api/tournaments`, `/api/tournaments/[id]` `PUT`/`DELETE`, `/api/tournaments/[id]/match`, `/api/aliases`, `/api/upload*`, `/api/storage-stats`); kept `GET /api/tournaments/[id]` public read-only for `/live/[id]`.
- **New Pages & Flows:**
  - `src/app/page.tsx`: Public **CourtPlay Landing Page** when signed out; **Sport Picker** (**Padel** active → `/padel`, **Badminton** disabled / Coming Soon) when signed in.
  - `src/app/login/page.tsx` & `src/app/register/page.tsx`: Mobile-first bilingual (EN/ID) auth pages with password visibility toggle.
  - `src/app/padel/page.tsx`: Moved Padel tournament dashboard here with `Switch Sport` back link and `sport === 'padel'` filter.
  - Updated `src/context/AppContext.tsx` & `src/components/AppShell.tsx` (removed `LoginGate.tsx`, added `/padel` nav tab, `courtplay:refresh` event).
- **100% Rebranding Sweep (Zero Leftover MC Padel Hits in `src/`):**
  - Rebranded `LiveIntroOverlay.tsx`, `/live/[id]`, `/live/demo`, `not-found.tsx`, `exports.ts`, `recapExport.ts`, `SettingsModal.tsx`, `ShareModal.tsx`, `ProfileRecapShareModal.tsx`, `ExportModals.tsx`, `SpinWheelModal.tsx`, `ScoreboardModal.tsx`, `PlayerAnalysisModal.tsx`, `AssignTeamsModal.tsx`, `ManageParticipantsModal.tsx`, `MatchTypePicker.tsx`, `SimulationModal.tsx`, `/profile/**`, `/create-tournament`, `/tournament/[id]`, `reclub/route.ts`, `VisitTracker.tsx`, `playerAnalytics.ts`, and `package.json` (`"name": "courtplay"`).
  - Removed `@mcpadelbandung` CTAs and old burgundy/gold/cream hexes.

## In Progress / Blockers
- None. All v1 code, auth, rebranding, isolated storage, database, and production deployment are live and healthy.

## Next Steps
- Optional future features:
  - Google OAuth login & password reset flow.
  - Badminton tournament module (formats, scoring, courts, leaderboard).
  - Custom domain attachment for CourtPlay.
  - Organizer custom community logo upload for share PNG templates.

## Environment Notes
- Required `.env.local` / Vercel env var keys (do not commit `.env*`; never store values here):
  - `DATABASE_URL` (brand-new Neon Postgres database for CourtPlay)
  - `BLOB_READ_WRITE_TOKEN` (brand-new Vercel Blob store for CourtPlay)
  - `AUTH_SECRET` (random 32+ byte hex secret)
  - `ADMIN_EMAIL` (`admin@courtplay.com` — auto-bootstrapped as `role='admin'`)
  - `ADMIN_PASSWORD` (secret password for initial admin login; never commit to Git)
- On a new Windows or macOS machine:
  1. `git pull`
  2. `npm install`
  3. Link to the **CourtPlay** Vercel project (NOT `mcpadel`), then pull env vars: `npx vercel env pull .env.local`
  4. `npm run dev`
- On Windows PowerShell if `npm.ps1` / `npx.ps1` is blocked, run via `cmd /c "npm ..."` or `cmd /c "npx ..."`.
