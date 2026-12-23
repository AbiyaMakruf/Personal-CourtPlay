# Project Handoff — CourtPlay

- **Last Updated:** 2026-12-23 22:15 +07:00
- **Last Device:** Windows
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
- On a new Windows or macOS machine:
  1. `git pull`
  2. `npm install`
  3. Link to the **CourtPlay** Vercel project (NOT `mcpadel`), then pull env vars: `npx vercel env pull .env.local`
  4. `npm run dev`
- On Windows PowerShell if `npm.ps1` / `npx.ps1` is blocked, run via `cmd /c "npm ..."` or `cmd /c "npx ..."`.
