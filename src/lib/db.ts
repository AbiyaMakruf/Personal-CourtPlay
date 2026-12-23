import { neon } from '@neondatabase/serverless';
import { advanceKnockoutWinners } from '@/lib/matchmaker';
import { Match, Tournament } from '@/types/tournament';

function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL
  );
}

export function isDbConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

const globalForCache = globalThis as unknown as {
  __courtplayShortCache?: Map<string, Tournament>;
  __courtplayDeletedCache?: Map<string, Set<string>>;
};

function getWarmCache(): Map<string, Tournament> {
  if (!globalForCache.__courtplayShortCache) {
    globalForCache.__courtplayShortCache = new Map<string, Tournament>();
  }
  return globalForCache.__courtplayShortCache;
}

function getWarmDeletedCache(): Map<string, Set<string>> {
  if (!globalForCache.__courtplayDeletedCache) {
    globalForCache.__courtplayDeletedCache = new Map<string, Set<string>>();
  }
  return globalForCache.__courtplayDeletedCache;
}

/** Retrieve a tournament snapshot from warm server memory (public read for /live/[id]). */
export function getWarmCacheTournament(id: string): Tournament | null {
  return getWarmCache().get(id) || null;
}

/** List all tournament snapshots owned by userId in warm server memory. */
export function listWarmCacheTournaments(userId: string): Tournament[] {
  return Array.from(getWarmCache().values())
    .filter((t) => t.ownerId === userId)
    .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
}

/** List all tournament snapshots across all users in warm server memory (admin use). */
export function listAllWarmCacheTournaments(): Tournament[] {
  return Array.from(getWarmCache().values()).sort(
    (a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || '')
  );
}

/** Delete any tournament snapshot from warm server memory regardless of owner (admin use). */
export function adminDeleteWarmCacheTournament(id: string): Tournament | null {
  const cache = getWarmCache();
  const existing = cache.get(id) || null;
  if (!existing) return null;
  cache.delete(id);
  return existing;
}

/** Delete all tournament snapshots owned by userId from warm server memory (admin user deletion). */
export function deleteWarmCacheTournamentsByOwner(userId: string): void {
  const cache = getWarmCache();
  for (const [id, t] of cache.entries()) {
    if (t.ownerId === userId) {
      cache.delete(id);
    }
  }
  getWarmDeletedCache().delete(userId);
}

/** List deleted tournament IDs for userId in warm server memory. */
export function listWarmCacheDeletedIds(userId: string): string[] {
  const set = getWarmDeletedCache().get(userId);
  return set ? Array.from(set) : [];
}

/** Upsert a tournament snapshot in warm server memory with owner scoping & optimistic locking. */
export function upsertWarmCacheTournament(
  userId: string,
  tournament: Tournament,
  expectedUpdatedAt?: string
): UpsertTournamentResult {
  const deletedSet = getWarmDeletedCache().get(userId);
  if (deletedSet?.has(tournament.id)) return { status: 'deleted' };

  const existing = getWarmCache().get(tournament.id);
  if (existing && existing.ownerId && existing.ownerId !== userId) {
    return { status: 'forbidden' };
  }

  if (existing && expectedUpdatedAt && existing.updatedAt) {
    const serverMs = Date.parse(existing.updatedAt);
    const expectedMs = Date.parse(expectedUpdatedAt);
    if (!Number.isNaN(serverMs) && !Number.isNaN(expectedMs) && serverMs > expectedMs) {
      return { status: 'conflict', serverTournament: existing };
    }
  }

  const stamped: Tournament = {
    ...tournament,
    ownerId: userId,
    sport: tournament.sport || 'padel',
  };
  getWarmCache().set(stamped.id, stamped);
  return { status: 'saved' };
}

/** Remove a tournament snapshot from warm server memory with owner check. */
export function deleteWarmCacheTournament(
  userId: string,
  id: string
): DeleteTournamentResult {
  const cache = getWarmCache();
  const existing = cache.get(id);
  if (!existing) return 'not_found';
  if (existing.ownerId && existing.ownerId !== userId) return 'forbidden';

  cache.delete(id);
  const deletedMap = getWarmDeletedCache();
  let set = deletedMap.get(userId);
  if (!set) {
    set = new Set<string>();
    deletedMap.set(userId, set);
  }
  set.add(id);
  return 'deleted';
}

function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  return neon(url);
}

let schemaReady = false;
let schemaPromise: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (schemaReady) return;
  if (schemaPromise) return schemaPromise;

  schemaPromise = (async () => {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE`;
    await sql`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id)`;
    await sql`
      CREATE TABLE IF NOT EXISTS tournaments (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        sport TEXT NOT NULL DEFAULT 'padel',
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS tournaments_user_updated_idx
      ON tournaments (user_id, updated_at DESC)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS deleted_tournaments (
        user_id TEXT NOT NULL,
        id TEXT NOT NULL,
        deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, id)
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS player_aliases (
        user_id TEXT NOT NULL,
        alias TEXT NOT NULL,
        canonical TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, alias)
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS site_visits (
        id BIGSERIAL PRIMARY KEY,
        visitor_id TEXT NOT NULL,
        path TEXT NOT NULL,
        device TEXT NOT NULL DEFAULT 'desktop',
        is_new BOOLEAN NOT NULL DEFAULT FALSE,
        ts TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS site_visits_ts_idx ON site_visits (ts)`;
    schemaReady = true;
  })();

  try {
    await schemaPromise;
  } catch (err) {
    schemaPromise = null;
    throw err;
  }
}

export function getSqlClient() {
  return getSql();
}

/** IDs of tournaments deleted on the server by a user (tombstones) so stale devices cannot resurrect them. */
export async function dbListDeletedIds(userId: string): Promise<string[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id FROM deleted_tournaments
    WHERE user_id = ${userId}
  `;
  return rows.map((r) => r.id as string);
}

export async function dbIsDeleted(userId: string, id: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT 1 FROM deleted_tournaments
    WHERE user_id = ${userId} AND id = ${id}
    LIMIT 1
  `;
  return rows.length > 0;
}

export async function dbListTournaments(userId: string): Promise<Tournament[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT data FROM tournaments
    WHERE user_id = ${userId}
    ORDER BY updated_at DESC
  `;
  return rows.map((r) => r.data as Tournament);
}

/** Public single-tournament read used by /live/[id]. */
export async function dbGetTournament(id: string): Promise<Tournament | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT data FROM tournaments
    WHERE id = ${id}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return rows[0].data as Tournament;
}

export async function dbGetTournamentOwner(id: string): Promise<string | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT user_id FROM tournaments
    WHERE id = ${id}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return rows[0].user_id as string;
}

export type UpsertTournamentResult =
  | { status: 'saved' }
  | { status: 'deleted' }
  | { status: 'forbidden' }
  | { status: 'conflict'; serverTournament: Tournament };

/**
 * Upserts a tournament into Neon Postgres scoped to userId.
 * Rejects writes for deleted (tombstoned) IDs, prevents cross-user overwrites,
 * and enforces optimistic locking when expectedUpdatedAt is supplied.
 */
export async function dbUpsertTournament(
  userId: string,
  tournament: Tournament,
  expectedUpdatedAt?: string
): Promise<UpsertTournamentResult> {
  await ensureSchema();
  const sql = getSql();
  if (await dbIsDeleted(userId, tournament.id)) return { status: 'deleted' };

  const ownerRows = await sql`
    SELECT user_id, data FROM tournaments
    WHERE id = ${tournament.id}
    LIMIT 1
  `;
  if (ownerRows.length > 0) {
    const existingOwner = ownerRows[0].user_id as string;
    if (existingOwner !== userId) {
      return { status: 'forbidden' };
    }
    if (expectedUpdatedAt) {
      const existing = ownerRows[0].data as Tournament;
      if (existing?.updatedAt) {
        const serverMs = Date.parse(existing.updatedAt);
        const expectedMs = Date.parse(expectedUpdatedAt);
        if (!Number.isNaN(serverMs) && !Number.isNaN(expectedMs) && serverMs > expectedMs) {
          return { status: 'conflict', serverTournament: existing };
        }
      }
    }
  }

  const sport = tournament.sport || 'padel';
  const stamped: Tournament = {
    ...tournament,
    ownerId: userId,
    sport,
  };
  const payload = JSON.stringify(stamped);

  await sql`
    INSERT INTO tournaments (id, user_id, sport, data, updated_at)
    VALUES (${stamped.id}, ${userId}, ${sport}, ${payload}::jsonb, NOW())
    ON CONFLICT (id)
    DO UPDATE SET sport = EXCLUDED.sport, data = EXCLUDED.data, updated_at = NOW()
    WHERE tournaments.user_id = ${userId}
  `;
  return { status: 'saved' };
}

export type DeleteTournamentResult = 'deleted' | 'not_found' | 'forbidden';

export async function dbDeleteTournament(
  userId: string,
  id: string
): Promise<DeleteTournamentResult> {
  await ensureSchema();
  const sql = getSql();
  const owner = await dbGetTournamentOwner(id);
  if (!owner) return 'not_found';
  if (owner !== userId) return 'forbidden';

  await sql`DELETE FROM tournaments WHERE id = ${id} AND user_id = ${userId}`;
  await sql`
    INSERT INTO deleted_tournaments (user_id, id)
    VALUES (${userId}, ${id})
    ON CONFLICT (user_id, id) DO NOTHING
  `;
  return 'deleted';
}

export interface LogItem {
  id: string;
  timestamp: string;
  message: string;
}

export type PatchMatchResult =
  | { status: 'ok'; tournament: Tournament }
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'locked' };

/** Fallback per-match atomic update in warm server memory when Postgres is not configured. */
export function patchWarmCacheTournamentMatch(
  userId: string,
  id: string,
  roundNumber: number,
  updatedMatch: Match,
  logEntry?: LogItem
): PatchMatchResult {
  const existing = getWarmCacheTournament(id);
  if (!existing) return { status: 'not_found' };
  if (existing.ownerId && existing.ownerId !== userId) return { status: 'forbidden' };
  if (existing.status === 'finished') return { status: 'locked' };

  let nextRounds = existing.rounds.map((r) =>
    r.number === roundNumber
      ? {
          ...r,
          matches: r.matches.map((m) => (m.id === updatedMatch.id ? updatedMatch : m)),
        }
      : r
  );
  if (existing.format === 'knockout' || existing.format === 'group_stage') {
    nextRounds = advanceKnockoutWinners(nextRounds);
  }
  const updated: Tournament = {
    ...existing,
    ownerId: userId,
    sport: existing.sport || 'padel',
    rounds: nextRounds,
    updatedAt: new Date().toISOString(),
    logs: logEntry ? [logEntry, ...existing.logs] : existing.logs,
  };
  getWarmCache().set(updated.id, updated);
  return { status: 'ok', tournament: updated };
}

/** Atomically update a single match score inside PostgreSQL JSONB so concurrent court updates never overwrite each other. */
export async function dbPatchTournamentMatch(
  userId: string,
  id: string,
  roundNumber: number,
  updatedMatch: Match,
  logEntry?: LogItem
): Promise<PatchMatchResult> {
  await ensureSchema();
  const sql = getSql();
  const matchJson = JSON.stringify(updatedMatch);
  const now = new Date().toISOString();
  const logArrayJson = JSON.stringify(logEntry ? [logEntry] : []);
  const hasLog = Boolean(logEntry);

  const rows = await sql`
    UPDATE tournaments
    SET data = jsonb_set(
      jsonb_set(
        jsonb_set(
          data,
          '{rounds}',
          (
            SELECT jsonb_agg(
              CASE
                WHEN (r->>'number')::int = ${roundNumber} THEN
                  jsonb_set(
                    r,
                    '{matches}',
                    (
                      SELECT jsonb_agg(
                        CASE WHEN m->>'id' = ${updatedMatch.id} THEN ${matchJson}::jsonb ELSE m END
                      )
                      FROM jsonb_array_elements(r->'matches') m
                    )
                  )
                ELSE r
              END
            )
            FROM jsonb_array_elements(data->'rounds') r
          )
        ),
        '{updatedAt}',
        to_jsonb(${now}::text)
      ),
      '{logs}',
      CASE
        WHEN ${hasLog} THEN (${logArrayJson}::jsonb || COALESCE(data->'logs', '[]'::jsonb))
        ELSE COALESCE(data->'logs', '[]'::jsonb)
      END
    ),
    updated_at = NOW()
    WHERE id = ${id}
      AND user_id = ${userId}
      AND COALESCE(data->>'status', 'active') <> 'finished'
    RETURNING data
  `;

  if (rows.length === 0) {
    const ownerRows = await sql`
      SELECT user_id FROM tournaments WHERE id = ${id} LIMIT 1
    `;
    if (ownerRows.length === 0) return { status: 'not_found' };
    if ((ownerRows[0].user_id as string) !== userId) return { status: 'forbidden' };
    return { status: 'locked' };
  }

  let updated = rows[0].data as Tournament;
  if (updated.format === 'knockout' || updated.format === 'group_stage') {
    const advancedRounds = advanceKnockoutWinners(updated.rounds);
    updated = { ...updated, rounds: advancedRounds };
    await dbUpsertTournament(userId, updated);
  }
  return { status: 'ok', tournament: updated };
}
