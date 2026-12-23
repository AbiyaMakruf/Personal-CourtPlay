import { NextRequest, NextResponse } from 'next/server';
import { ensureBootstrapAdmin, getCurrentUser, updateUserName } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  await ensureBootstrapAdmin();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { user: null },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return NextResponse.json(
    { user },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PATCH(req: NextRequest) {
  await ensureBootstrapAdmin();
  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { name?: string } | null = null;
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const name = String(body?.name ?? '').trim();
  if (name.length < 2) {
    return NextResponse.json(
      { error: 'Name must be at least 2 characters.' },
      { status: 400 }
    );
  }
  if (name.length > 80) {
    return NextResponse.json(
      { error: 'Name must be at most 80 characters.' },
      { status: 400 }
    );
  }

  try {
    const updated = await updateUserName(current.id, name);
    if (!updated) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    return NextResponse.json(
      { user: updated },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('PATCH /api/auth/me error:', err);
    return NextResponse.json(
      { error: 'Failed to update profile.' },
      { status: 500 }
    );
  }
}
