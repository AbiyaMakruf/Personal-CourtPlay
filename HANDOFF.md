# Project Handoff — MC Padel

- **Last Updated:** 2026-12-22 02:34 +07:00
- **Last Device:** Windows
- **Active Branch / Commit:** `main` (Court Reveal intro on `/live/[id]`)
- **Live Production URL:** `https://mcpadel.my.id`

## Completed
- **Court Reveal Intro on `/live/[id]` (`src/app/live/[id]/page.tsx`, `src/components/LiveIntroOverlay.tsx`):** Integrated the approved `court-reveal` sliding burgundy court-door intro animation onto shared live links (`/live/[id]`) with real tournament name, format, optional location (hidden when empty), and live status. Triggers once on page open (~2.4s auto-open + Skip button) and never re-triggers on background polling.
- **Live Intro Animation Showcase (`/live/demo`):** Added reusable `src/components/LiveIntroOverlay.tsx` + GPU-accelerated keyframes in `src/app/globals.css` + standalone preview page `src/app/live/demo/page.tsx` showcasing 3 MC Padel styles (`court-reveal`, `luxury-splash`, `rally-loader`) with auto-advance (~2.4s), Skip button, Replay, Light/Dark toggle, and shareable `?style=` link copy (without modifying `/live/[id]`).
- **Remove `/discover` Page:** Deleted `src/app/discover/page.tsx` and updated `src/app/not-found.tsx` to remove the `/discover` link/`Compass` icon, replacing the secondary actions with a full-width Go Back button.
- **Windows Environment Setup:** Installed Node.js LTS (`v26.15.1` / `npm 11.21.3`), configured Git identity (`abiyamakruf`), installed `node_modules`, linked Vercel (`abiyamakruf/mcpadel`), pulled `.env.local` (`DATABASE_URL` & `BLOB_READ_WRITE_TOKEN` verified), and updated `.gitignore` with `.vercel` and `.env*`.
- **Custom MC Padel 404 Page (`src/app/not-found.tsx`):** Added a custom bilingual (ID/EN), light/dark-mode compatible 404 page matching MC Padel theme tokens (`--bg-page`, `--primary`, `--gold`, `.mc-net-pattern`), stylized padel court + out-of-bounds ball SVG, and Home / Go Back / Discover actions (outside `AppShell` so unauthenticated visitors see it cleanly).
- **Multi-Device Workflow Setup:** Added `.agents/rules/multi-device-workflow.md` (`always_on`), `.gitattributes` (LF line-endings), and `HANDOFF.md`.
- **Americano Settings & PDLUP Parity (`src/lib/matchmaker.ts`, `src/app/create-tournament/page.tsx`, `src/components/TournamentInfoModal.tsx`):**
  - Added **Americano Settings** across all 8 Americano-family formats: `Number of Rounds` (`Full (Round Robin)` enabled; `By Rounds` & `By Duration` disabled) and `Court Usage` (`Fill All Courts` with PDLUP `Math.floor` parity vs `Allow Fewer Courts` with `Math.ceil` exact Round Robin).
  - Added `allow_fewer` final-round court cap for `club_team_americano` (verified in automated & live Chrome UAT).
- **Fixed-Partner / Team UX & Full Reclub Names (`src/components/AssignTeamsModal.tsx`, `src/app/create-tournament/page.tsx`):**
  - `AssignTeamsModal` uses clean `A & B` naming and preserves full Reclub names in `Participant.members`.
  - Added 1-tap Reclub clipboard paste button, inline participant/team rename popup, and Individual ↔ Team format switch reset confirmation modal.
- **Statistics Enhancements #4, #6, #7, #12 (`src/lib/playerAnalytics.ts`, `src/app/profile/stats/page.tsx`, `src/app/api/aliases/route.ts`, `src/lib/db.ts`, `src/lib/recapExport.ts`):**
  - **#4:** Player Retention, Cohort & "Miss You List" (with 1-tap copy).
  - **#6:** Cross-Tournament Chemistry (Best Partner, Most Frequent Partner, Toughest Rival, Top Community Duos) + split team members by `members`.
  - **#7:** 5-Session Form Trend & Consistency Score (`0–100`).
  - **#12:** Persistent `player_aliases` merger in Neon Postgres + smart duplicate suggestions, synced with Story Recap (SG) PNG generator.
- **Earlier Shipped Features:** `/profile/documentation` grouped gallery, `/api/visit` bot/prefetch filter, Home Sort By (`date_desc` default) & Group By accordions, in-game Edit Tournament settings (`+M` & scoring rule with confirmation/warnings), and Vercel Blob auto-delete on tournament deletion.

## In Progress / Blockers
- None. Working tree is clean and live production is healthy (`HTTP 200`).

## Next Steps
- Optional remaining statistics items from the analyst roadmap (`#1`–`#3` Website funnel/traffic, `#5` Monthly MVP Power Ranking, `#8` Late/Early leave discipline, `#9`–`#11` Court demand heatmap & throughput).
- Optional P0 server-side auth & API route protection.

## Environment Notes
- Required `.env.local` keys (do not commit `.env*`; never store values here):
  - `DATABASE_URL` (Neon Postgres)
  - `BLOB_READ_WRITE_TOKEN` (Vercel Blob)
- On a new Windows or macOS machine:
  1. `git pull`
  2. `npm install`
  3. Pull env vars via `npx vercel env pull .env.local` (or copy `.env.local` securely)
  4. `npm run dev`
