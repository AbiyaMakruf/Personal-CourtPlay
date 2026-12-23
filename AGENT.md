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
8. **Never commit secrets.** `.env*` and `.vercel` are git-ignored; use `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, and `AUTH_SECRET` from env only.
9. **Reclub import** imports player names only; never touch the tournament name.
10. **Share image templates** must stay transparent by default (`clearRect`), have no footer text, and include the CourtPlay logo (`/brand/logo-mark.png`).
11. **Multi-user isolation.** Every private API route must call `getCurrentUser()` and scope reads/writes to `user.id`. Only `GET /api/tournaments/[id]` stays public (read-only) for `/live/[id]`.

## Architecture notes

- **Routing & Flow:**
  - `/` (`src/app/page.tsx`): unauthenticated visitors see the **CourtPlay Landing Page**; authenticated users see the **Sport Picker** (**Padel** active → `/padel`, **Badminton** disabled / Coming Soon).
  - `/login` & `/register`: custom email + password auth backed by Neon Postgres (`users`, `sessions`) and HTTP-only session cookie `courtplay_session`.
  - `/padel`: Padel tournament dashboard (moved from old `/`).
  - `/create-tournament`, `/tournament/[id]`, `/profile`, `/profile/stats`, `/profile/documentation`: protected via `AppShell` (redirects to `/login` when unauthenticated).
  - `/live/[id]`: public read-only spectator view (6s polling, Court Reveal intro).
- `src/lib/auth.ts` – `crypto.scryptSync` password hashing, `timingSafeEqual`, DB-backed sessions (with warm-memory fallback when `DATABASE_URL` is unset).
- `src/lib/db.ts` – Neon access (`users`, `sessions`, `tournaments` with `user_id` & `sport`, `deleted_tournaments` composite PK `(user_id, id)`, `player_aliases` composite PK `(user_id, alias)`, `site_visits`).
- `src/lib/matchmaker.ts` – all pairing/scheduling logic (19 formats including Americano, Mexicano family, KOTH, Knockout, Group+Knockout, `reshuffleRoundSmart`).
- `src/context/AppContext.tsx` – global state, session loading via `/api/auth/me`, `login`/`register`/`logout`, synchronous tournament sync, Pull-to-Refresh (`courtplay:refresh`).
- `src/lib/exports.ts` & `src/lib/recapExport.ts` – PDF/Excel export and transparent PNG leaderboard/recap canvas rendering branded for CourtPlay.
- Brand assets: `public/brand/logo-horizontal.png`, `public/brand/logo-stacked.png`, `public/brand/logo-mark.png`, and PWA icons in `public/icons/`.

## Workflow expectations

- Always follow `.agents/rules/multi-device-workflow.md` (`git pull`, read `HANDOFF.md` at session start; `npm run build`, update `HANDOFF.md`, commit & push at session end).
- Reply to the user concisely (user speaks Indonesian).
