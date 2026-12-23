import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import {
  deleteWarmCacheTournamentsByOwner,
  ensureSchema,
  getSqlClient,
  isDbConfigured,
  listAllWarmCacheTournaments,
} from '@/lib/db';
import { AuthUser } from '@/types/tournament';

export const SESSION_COOKIE_NAME = 'courtplay_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

interface StoredUser extends AuthUser {
  role: 'user' | 'admin';
  isActive: boolean;
  passwordHash: string;
  createdAt: string;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  isActive: boolean;
  createdAt: string;
  tournamentCount: number;
  padelCount: number;
  badmintonCount: number;
}

interface StoredSession {
  userId: string;
  expiresAt: number;
}

const globalForAuth = globalThis as unknown as {
  __courtplayUsers?: Map<string, StoredUser>;
  __courtplaySessions?: Map<string, StoredSession>;
};

function getWarmUsers(): Map<string, StoredUser> {
  if (!globalForAuth.__courtplayUsers) {
    globalForAuth.__courtplayUsers = new Map<string, StoredUser>();
  }
  return globalForAuth.__courtplayUsers;
}

function getWarmSessions(): Map<string, StoredSession> {
  if (!globalForAuth.__courtplaySessions) {
    globalForAuth.__courtplaySessions = new Map<string, StoredSession>();
  }
  return globalForAuth.__courtplaySessions;
}

function normalizeRole(value: unknown): 'user' | 'admin' {
  return value === 'admin' ? 'admin' : 'user';
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export function generateUserId(): string {
  return `usr_${randomUUID().replace(/-/g, '')}`;
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export async function findUserByEmail(
  email: string
): Promise<(AuthUser & { passwordHash: string; createdAt: string }) | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  if (!isDbConfigured()) {
    for (const user of getWarmUsers().values()) {
      if (user.email === normalized) {
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          passwordHash: user.passwordHash,
          createdAt: user.createdAt,
        };
      }
    }
    return null;
  }

  await ensureSchema();
  const sql = getSqlClient();
  const rows = await sql`
    SELECT id, name, email, role, is_active, password_hash, created_at
    FROM users
    WHERE email = ${normalized}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    role: normalizeRole(r.role),
    isActive: r.is_active !== false,
    passwordHash: r.password_hash as string,
    createdAt: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
  };
}

export async function findUserById(userId: string): Promise<AuthUser | null> {
  if (!userId) return null;

  if (!isDbConfigured()) {
    const user = getWarmUsers().get(userId);
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };
  }

  await ensureSchema();
  const sql = getSqlClient();
  const rows = await sql`
    SELECT id, name, email, role, is_active
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    role: normalizeRole(r.role),
    isActive: r.is_active !== false,
  };
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  role?: 'user' | 'admin';
  isActive?: boolean;
}): Promise<AuthUser> {
  const id = generateUserId();
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const role: 'user' | 'admin' = input.role === 'admin' ? 'admin' : 'user';
  const isActive = input.isActive !== false;

  if (!isDbConfigured()) {
    for (const u of getWarmUsers().values()) {
      if (u.email === email) {
        const err = new Error('Duplicate email') as Error & { code?: string };
        err.code = '23505';
        throw err;
      }
    }
    const stored: StoredUser = {
      id,
      name,
      email,
      role,
      isActive,
      passwordHash: input.passwordHash,
      createdAt: new Date().toISOString(),
    };
    getWarmUsers().set(id, stored);
    return { id, name, email, role, isActive };
  }

  await ensureSchema();
  const sql = getSqlClient();
  await sql`
    INSERT INTO users (id, name, email, password_hash, role, is_active)
    VALUES (${id}, ${name}, ${email}, ${input.passwordHash}, ${role}, ${isActive})
  `;
  return { id, name, email, role, isActive };
}

export async function ensureBootstrapAdmin(): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) return;

  try {
    const existing = await findUserByEmail(adminEmail);
    if (existing) {
      if (existing.role !== 'admin' || !existing.isActive) {
        if (!isDbConfigured()) {
          const warm = getWarmUsers().get(existing.id);
          if (warm) {
            warm.role = 'admin';
            warm.isActive = true;
          }
        } else {
          await ensureSchema();
          const sql = getSqlClient();
          await sql`
            UPDATE users
            SET role = 'admin', is_active = TRUE
            WHERE id = ${existing.id}
          `;
        }
      }
      return;
    }

    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || !adminPassword.trim()) return;

    await createUser({
      name: 'CourtPlay Admin',
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      role: 'admin',
      isActive: true,
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === '23505') {
      // Another request created the bootstrap admin concurrently; ensure it is promoted & active.
      if (isDbConfigured()) {
        try {
          await ensureSchema();
          const sql = getSqlClient();
          await sql`
            UPDATE users
            SET role = 'admin', is_active = TRUE
            WHERE email = ${adminEmail}
          `;
        } catch (promoteErr) {
          console.error('ensureBootstrapAdmin promote race error:', promoteErr);
        }
      }
      return;
    }
    console.error('ensureBootstrapAdmin error:', err);
  }
}

export async function updateUserName(userId: string, name: string): Promise<AuthUser | null> {
  const trimmed = name.trim();
  if (!userId || trimmed.length < 2) return null;

  if (!isDbConfigured()) {
    const user = getWarmUsers().get(userId);
    if (!user) return null;
    user.name = trimmed;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };
  }

  await ensureSchema();
  const sql = getSqlClient();
  const rows = await sql`
    UPDATE users
    SET name = ${trimmed}
    WHERE id = ${userId}
    RETURNING id, name, email, role, is_active
  `;
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    role: normalizeRole(r.role),
    isActive: r.is_active !== false,
  };
}

export async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken();
  const expiresAtMs = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;

  if (!isDbConfigured()) {
    getWarmSessions().set(token, { userId, expiresAt: expiresAtMs });
    return token;
  }

  await ensureSchema();
  const sql = getSqlClient();
  const expiresAtIso = new Date(expiresAtMs).toISOString();
  await sql`
    INSERT INTO sessions (id, user_id, expires_at)
    VALUES (${token}, ${userId}, ${expiresAtIso}::timestamptz)
  `;
  return token;
}

export async function deleteSession(token: string): Promise<void> {
  if (!token) return;

  if (!isDbConfigured()) {
    getWarmSessions().delete(token);
    return;
  }

  await ensureSchema();
  const sql = getSqlClient();
  await sql`DELETE FROM sessions WHERE id = ${token}`;
}

export async function deleteSessionsByUserId(userId: string): Promise<void> {
  if (!userId) return;

  if (!isDbConfigured()) {
    const sessions = getWarmSessions();
    for (const [token, s] of sessions.entries()) {
      if (s.userId === userId) sessions.delete(token);
    }
    return;
  }

  await ensureSchema();
  const sql = getSqlClient();
  await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  if (!isDbConfigured()) {
    const session = getWarmSessions().get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      getWarmSessions().delete(token);
      return null;
    }
    const user = getWarmUsers().get(session.userId);
    if (!user || !user.isActive) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };
  }

  try {
    await ensureSchema();
    const sql = getSqlClient();
    const rows = await sql`
      SELECT u.id, u.name, u.email, u.role, u.is_active
      FROM sessions s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.id = ${token} AND s.expires_at > NOW()
      LIMIT 1
    `;
    if (rows.length === 0) return null;
    const r = rows[0];
    if (r.is_active === false) return null;
    return {
      id: r.id as string,
      name: r.name as string,
      email: r.email as string,
      role: normalizeRole(r.role),
      isActive: true,
    };
  } catch (err) {
    console.error('getCurrentUser error:', err);
    return null;
  }
}

export async function requireAdmin(): Promise<
  { user: AuthUser; error: null } | { user: null; status: 401 | 403 }
> {
  await ensureBootstrapAdmin();
  const user = await getCurrentUser();
  if (!user) return { user: null, status: 401 };
  if (user.role !== 'admin') return { user: null, status: 403 };
  return { user, error: null };
}

export async function listAllUsersWithStats(opts?: {
  q?: string;
  role?: 'all' | 'user' | 'admin';
}): Promise<AdminUserSummary[]> {
  const q = (opts?.q || '').trim().toLowerCase();
  const roleFilter = opts?.role === 'user' || opts?.role === 'admin' ? opts.role : 'all';

  if (!isDbConfigured()) {
    const tournaments = listAllWarmCacheTournaments();
    const countMap = new Map<string, { total: number; padel: number; badminton: number }>();
    for (const t of tournaments) {
      if (!t.ownerId) continue;
      const cur = countMap.get(t.ownerId) || { total: 0, padel: 0, badminton: 0 };
      cur.total++;
      if ((t.sport || 'padel') === 'badminton') cur.badminton++;
      else cur.padel++;
      countMap.set(t.ownerId, cur);
    }

    return Array.from(getWarmUsers().values())
      .filter((u) => {
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((u) => {
        const stats = countMap.get(u.id) || { total: 0, padel: 0, badminton: 0 };
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          isActive: u.isActive,
          createdAt: u.createdAt,
          tournamentCount: stats.total,
          padelCount: stats.padel,
          badmintonCount: stats.badminton,
        };
      });
  }

  await ensureSchema();
  const sql = getSqlClient();
  const rows = await sql`
    SELECT
      u.id,
      u.name,
      u.email,
      u.role,
      u.is_active,
      u.created_at,
      COUNT(t.id)::int AS tournament_count,
      COUNT(t.id) FILTER (WHERE COALESCE(t.sport, 'padel') = 'padel')::int AS padel_count,
      COUNT(t.id) FILTER (WHERE COALESCE(t.sport, 'padel') = 'badminton')::int AS badminton_count
    FROM users u
    LEFT JOIN tournaments t ON t.user_id = u.id
    GROUP BY u.id, u.name, u.email, u.role, u.is_active, u.created_at
    ORDER BY u.created_at DESC
  `;

  return rows
    .map((r) => ({
      id: r.id as string,
      name: r.name as string,
      email: r.email as string,
      role: normalizeRole(r.role),
      isActive: r.is_active !== false,
      createdAt: r.created_at
        ? new Date(r.created_at as string).toISOString()
        : new Date().toISOString(),
      tournamentCount: Number(r.tournament_count || 0),
      padelCount: Number(r.padel_count || 0),
      badmintonCount: Number(r.badminton_count || 0),
    }))
    .filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
}

export async function updateUserByAdmin(
  userId: string,
  patch: {
    name?: string;
    email?: string;
    role?: 'user' | 'admin';
    isActive?: boolean;
    passwordHash?: string;
  }
): Promise<AuthUser | null> {
  if (!isDbConfigured()) {
    const user = getWarmUsers().get(userId);
    if (!user) return null;
    if (patch.email !== undefined) {
      const normalized = patch.email.trim().toLowerCase();
      for (const other of getWarmUsers().values()) {
        if (other.id !== userId && other.email === normalized) {
          const err = new Error('Duplicate email') as Error & { code?: string };
          err.code = '23505';
          throw err;
        }
      }
      user.email = normalized;
    }
    if (patch.name !== undefined) user.name = patch.name.trim();
    if (patch.role !== undefined) user.role = patch.role === 'admin' ? 'admin' : 'user';
    if (patch.isActive !== undefined) {
      user.isActive = patch.isActive;
      if (!patch.isActive) {
        await deleteSessionsByUserId(userId);
      }
    }
    if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };
  }

  await ensureSchema();
  const sql = getSqlClient();
  const existingRows = await sql`
    SELECT id, name, email, role, is_active, password_hash
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;
  if (existingRows.length === 0) return null;
  const current = existingRows[0];

  const nextName = patch.name !== undefined ? patch.name.trim() : (current.name as string);
  const nextEmail =
    patch.email !== undefined ? patch.email.trim().toLowerCase() : (current.email as string);
  const nextRole =
    patch.role !== undefined
      ? patch.role === 'admin'
        ? 'admin'
        : 'user'
      : normalizeRole(current.role);
  const nextIsActive =
    patch.isActive !== undefined ? patch.isActive : current.is_active !== false;
  const nextPasswordHash =
    patch.passwordHash !== undefined
      ? patch.passwordHash
      : (current.password_hash as string);

  const updatedRows = await sql`
    UPDATE users
    SET
      name = ${nextName},
      email = ${nextEmail},
      role = ${nextRole},
      is_active = ${nextIsActive},
      password_hash = ${nextPasswordHash}
    WHERE id = ${userId}
    RETURNING id, name, email, role, is_active
  `;
  if (updatedRows.length === 0) return null;
  if (!nextIsActive) {
    await deleteSessionsByUserId(userId);
  }
  const r = updatedRows[0];
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    role: normalizeRole(r.role),
    isActive: r.is_active !== false,
  };
}

export async function deleteUserByAdmin(userId: string): Promise<boolean> {
  if (!userId) return false;

  if (!isDbConfigured()) {
    const users = getWarmUsers();
    if (!users.has(userId)) return false;
    users.delete(userId);
    await deleteSessionsByUserId(userId);
    deleteWarmCacheTournamentsByOwner(userId);
    return true;
  }

  await ensureSchema();
  const sql = getSqlClient();
  await sql`DELETE FROM tournaments WHERE user_id = ${userId}`;
  await sql`DELETE FROM deleted_tournaments WHERE user_id = ${userId}`;
  await sql`DELETE FROM player_aliases WHERE user_id = ${userId}`;
  await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
  const deleted = await sql`
    DELETE FROM users
    WHERE id = ${userId}
    RETURNING id
  `;
  return deleted.length > 0;
}
