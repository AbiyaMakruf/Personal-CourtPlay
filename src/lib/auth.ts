import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { ensureSchema, getSqlClient, isDbConfigured } from '@/lib/db';
import { AuthUser } from '@/types/tournament';

export const SESSION_COOKIE_NAME = 'courtplay_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

interface StoredUser extends AuthUser {
  passwordHash: string;
  createdAt: string;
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
): Promise<(AuthUser & { passwordHash: string }) | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  if (!isDbConfigured()) {
    for (const user of getWarmUsers().values()) {
      if (user.email === normalized) {
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          passwordHash: user.passwordHash,
        };
      }
    }
    return null;
  }

  await ensureSchema();
  const sql = getSqlClient();
  const rows = await sql`
    SELECT id, name, email, password_hash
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
    passwordHash: r.password_hash as string,
  };
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<AuthUser> {
  const id = generateUserId();
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  if (!isDbConfigured()) {
    const stored: StoredUser = {
      id,
      name,
      email,
      passwordHash: input.passwordHash,
      createdAt: new Date().toISOString(),
    };
    getWarmUsers().set(id, stored);
    return { id, name, email };
  }

  await ensureSchema();
  const sql = getSqlClient();
  await sql`
    INSERT INTO users (id, name, email, password_hash)
    VALUES (${id}, ${name}, ${email}, ${input.passwordHash})
  `;
  return { id, name, email };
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
    if (!user) return null;
    return { id: user.id, name: user.name, email: user.email };
  }

  try {
    await ensureSchema();
    const sql = getSqlClient();
    const rows = await sql`
      SELECT u.id, u.name, u.email
      FROM sessions s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.id = ${token} AND s.expires_at > NOW()
      LIMIT 1
    `;
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id as string,
      name: r.name as string,
      email: r.email as string,
    };
  } catch (err) {
    console.error('getCurrentUser error:', err);
    return null;
  }
}
