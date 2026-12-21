# Project Handoff — MC Padel

- **Last Updated:** 2026-12-22 01:56 +07:00
- **Last Device:** macOS
- **Active Branch / Commit:** `main` (`b68cff2` + workflow setup)
- **Live Production URL:** `https://mcpadel.my.id`

## Completed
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
