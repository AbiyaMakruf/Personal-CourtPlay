import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  createSession,
  ensureBootstrapAdmin,
  findUserByEmail,
  getSessionCookieOptions,
  verifyPassword,
} from '@/lib/auth';

export async function POST(req: NextRequest) {
  await ensureBootstrapAdmin();

  let body: { email?: string; password?: string } | null = null;
  try {
    body = (await req.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');

  if (!email || !password) {
    return NextResponse.json(
      { error: 'Email and password are required.' },
      { status: 400 }
    );
  }

  try {
    const userRecord = await findUserByEmail(email);
    if (!userRecord || !verifyPassword(password, userRecord.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (userRecord.isActive === false) {
      return NextResponse.json(
        { error: 'Account is suspended.' },
        { status: 403 }
      );
    }

    const token = await createSession(userRecord.id);
    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      isActive: true,
    };

    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return res;
  } catch (err) {
    console.error('POST /api/auth/login error:', err);
    return NextResponse.json(
      { error: 'Failed to sign in.' },
      { status: 500 }
    );
  }
}
