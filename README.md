# README — CourtPlay

**CourtPlay** is a mobile-first multi-sport racket tournament manager (PWA). **Padel** is live in v1 with 19 automated formats, public live score pages, uncompressed photo documentation, transparent Instagram PNG exports, PDF/Excel exports, and community player analytics. **Badminton** is planned and shown as *Coming Soon* on the Sport Picker.

## Tech Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Neon Postgres (`@neondatabase/serverless`) · Vercel Blob (`@vercel/blob` & `@vercel/blob/client`) · Node `crypto.scrypt` custom auth · lucide-react · jsPDF / xlsx · qrcode.react

## Key Routes

| Route | Access | Description |
| --- | --- | --- |
| `/` | Public / Auth | **Landing Page** when signed out; **Sport Picker** (Padel active, Badminton disabled) when signed in |
| `/login` | Public | Email & password sign-in |
| `/register` | Public | Account registration |
| `/padel` | Auth | Padel tournament dashboard (search, sort, group by, bulk actions) |
| `/create-tournament` | Auth | Create Padel tournament (19 formats + Reclub import) |
| `/tournament/[id]` | Auth (Owner) | Host tournament view (`Rounds`, `Leaderboard`, `Documentation`) |
| `/live/[id]` | Public | Read-only spectator view with auto-polling & Court Reveal intro |
| `/profile`, `/profile/stats`, `/profile/documentation` | Auth | Organizer profile, analytics, storage meter & photo gallery |

## Environment Variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string for users, sessions, tournaments, aliases, and visits |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for photo documentation uploads and storage stats |
| `AUTH_SECRET` | Random secret key reserved for session/token signing |

Never commit `.env*` files or `.vercel/`.

## Getting Started

```bash
npm install
# Configure .env.local with DATABASE_URL, BLOB_READ_WRITE_TOKEN, AUTH_SECRET
npm run dev    # http://localhost:3000
npm run build  # production build check
```

## Multi-User Isolation

- Each user account has its own private tournaments, deleted tombstones, and player aliases (`user_id` scoped).
- Only `GET /api/tournaments/[id]` is public (read-only) so `/live/[id]` can be shared with players and spectators without login.

## License

Private project. All rights reserved.
