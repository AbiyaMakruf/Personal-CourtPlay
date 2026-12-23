# AGENT.md

Guidance for AI coding agents working on **CourtPlay** (Next.js 15, React 19, Tailwind v4, Neon Postgres, Vercel Blob).

## Critical Isolation Rule (Never Break!)

**CourtPlay** is a separate, public multi-user, multi-sport product evolved from **MC Padel**.
- **GitHub:** ONLY push to `https://github.com/AbiyaMakruf/Personal-CourtPlay.git`. NEVER touch `Personal-MCPadel.git`.
- **Vercel / Neon / Blob:** CourtPlay uses its own **brand-new Vercel project**, **brand-new Neon Postgres DB**, and **brand-new Vercel Blob store**. NEVER link to or modify `mcpadel` (`mcpadel.vercel.app` / `mcpadel.my.id`).

## Commands

- `npm run dev` – dev server (`http://localhost:3000`)
- `npm run build` – **must exit 0 before any deploy/commit claiming completion** (type-checks + lint)
- `npx vercel --prod --yes` – deploy to the **CourtPlay** Vercel project (verify `.vercel/project.json` first!)
- On Windows PowerShell where `npm.ps1` / `npx.ps1` are blocked by ExecutionPolicy, invoke via `cmd /c "npm ..."` and `cmd /c "npx ..."`.

## Hard rules

1. **Strict EN/ID parity.** Every user-facing string (labels, buttons, `aria-label`, placeholders, canvas text) must have both English and Indonesian via `isId = settings.language === 'id'`. No Indonesian text in `en` mode and vice versa.
2. **Mobile-first (390px viewport).** Touch-friendly controls, no horizontal overflow. The app is used in phone browsers (Android & iPhone) and iOS Add-to-Home-Screen PWA.
3. **iOS PWA Viewport.** Never add `viewportFit: 'cover'` in `src/app/layout.tsx` while `appleWebApp.statusBarStyle: 'black-translucent'` is active — it extends the header underneath the iPhone status bar/Dynamic Island in standalone PWA mode.
4. **Rules of Hooks.** In `src/app/tournament/[id]/page.tsx`, ALL hooks (`useState`, `useMemo`, `useEffect`, etc.) must stay **above** the first early `return`, otherwise page refresh triggers React Error #310.
5. **Dropdowns:** always use `src/components/SelectField.tsx`, never raw `<select>`.
6. **Destructive actions need a confirmation modal** (delete photo, delete participant, reshuffle, etc.).
7. **Design System:** Default **Dark Mode** (`Blackout` `#0C0C0C`–`#575757` + `Lime Chartreuse` `#A3CE14` / `#D7F462` / `#F4FDCA`) with derived accessible **Light Mode** (`#F7F9F4` / `#FFFFFF` + `#5F7D0E` / `#4C6311`). Buttons using `bg-[var(--primary)]` or `bg-[var(--cta-bg)]` MUST use `text-[var(--primary-fg)]` or `text-[var(--cta-fg)]` so dark-mode Lime buttons always have dark `#0C0C0C` text.
8. **Never commit secrets.** `.env*` and `.vercel` are git-ignored; use `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `AUTH_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from env only.
9. **Reclub import** imports player names only; never touch the tournament name.
10. **Share image templates** must stay transparent by default (`clearRect`), have no footer text, and include the CourtPlay logo (`/brand/logo-mark.png`).
11. **Multi-user & admin isolation.** Every private API route must call `getCurrentUser()` and scope reads/writes to `user.id`. Infra/global routes (`/api/admin/*`, `/api/storage-stats`, `GET /api/visit`) MUST call `requireAdmin()`. Only `GET /api/tournaments/[id]` and `POST /api/visit` stay public.

## Architecture notes

- **Routing & Flow:**
  - `/` (`src/app/page.tsx`): unauthenticated visitors see the **CourtPlay Landing Page**; authenticated users see the **Sport Picker** (**Padel** active → `/padel`, **Badminton** active → `/badminton`).
  - `/login` & `/register`: custom email + password auth backed by Neon Postgres (`users` with `role` & `is_active`, `sessions`) and HTTP-only session cookie `courtplay_session`.
  - `/padel` & `/badminton`: dedicated sport tournament dashboards (never mixed). Bottom nav stays minimal: **Home** (`/`) and **Profile** (`/profile`), plus **Admin** (`/admin`) visible only to `role === 'admin'`.
  - `/create-tournament` (Padel) & `/create-tournament?sport=badminton` (Badminton — 8 formats + 4 BWF Rally Point presets: BWF 21 Bo3, Single 21, Mabar 30, Quick 15).
  - `/admin`: Admin-only dashboard (`Overview` + Neon/Blob storage meters, `Users` CRUD, `Analytics` from `/api/visit`, `Tournaments` moderation).
  - `/profile`, `/profile/stats` (Players & Courts only, sport filter `Padel | Badminton`), `/profile/documentation` (sport filter `All | Padel | Badminton`).
  - `/live/[id]`: public read-only spectator view (6s polling, Court Reveal intro, sport badge & per-game Badminton score pills).
- `src/lib/auth.ts` – `crypto.scryptSync` password hashing, `timingSafeEqual`, DB-backed sessions, `ensureBootstrapAdmin()` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`), `requireAdmin()`.
- `src/lib/db.ts` – Neon access (`users`, `sessions`, `tournaments` with `user_id` & `sport`, `deleted_tournaments` composite PK `(user_id, id)`, `player_aliases` composite PK `(user_id, alias)`, `site_visits`).
- `src/lib/matchmaker.ts` – all pairing/scheduling logic (19 formats including Americano, Mexicano family, KOTH, Knockout, Group+Knockout, `reshuffleRoundSmart`).
- `src/context/AppContext.tsx` – global state, session loading via `/api/auth/me`, `login`/`register`/`logout`, synchronous tournament sync, Pull-to-Refresh (`courtplay:refresh`).
- `src/lib/exports.ts` & `src/lib/recapExport.ts` – PDF/Excel export and transparent PNG leaderboard/recap canvas rendering branded for CourtPlay.
- Brand assets: `public/brand/logo-horizontal.png`, `public/brand/logo-stacked.png`, `public/brand/logo-mark.png`, and PWA icons in `public/icons/`.

## Workflow expectations

- Always follow `.agents/rules/multi-device-workflow.md` (`git pull`, read `HANDOFF.md` at session start; `npm run build`, update `HANDOFF.md`, commit & push at session end).
- Reply to the user concisely (user speaks Indonesian).
