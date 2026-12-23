import { NextRequest, NextResponse } from 'next/server';
import {
  createUser,
  findUserByEmail,
  hashPassword,
  listAllUsersWithStats,
  requireAdmin,
} from '@/lib/auth';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const roleParam = searchParams.get('role') || 'all';
  const role: 'all' | 'user' | 'admin' =
    roleParam === 'user' || roleParam === 'admin' ? roleParam : 'all';

  try {
    const users = await listAllUsersWithStats({ q, role });
    return NextResponse.json(
      { users },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('GET /api/admin/users error:', err);
    return NextResponse.json(
      { error: 'Failed to load users.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status }
    );
  }

  let body: {
    name?: string;
    email?: string;
    password?: string;
    role?: 'user' | 'admin';
  } | null = null;
  try {
    body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: 'user' | 'admin';
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const name = String(body?.name ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  const role: 'user' | 'admin' = body?.role === 'admin' ? 'admin' : 'user';

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: 'Name must be between 2 and 80 characters.' },
      { status: 400 }
    );
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: 'Please enter a valid email address.' },
      { status: 400 }
    );
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: 'Password must be at least 8 characters.' },
      { status: 400 }
    );
  }

  try {
    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const user = await createUser({
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      isActive: true,
    });

    return NextResponse.json(
      {
        user: {
          ...user,
          isActive: true,
          createdAt: new Date().toISOString(),
          tournamentCount: 0,
          padelCount: 0,
          badmintonCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === '23505') {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }
    console.error('POST /api/admin/users error:', err);
    return NextResponse.json(
      { error: 'Failed to create user.' },
      { status: 500 }
    );
  }
}
