import { NextRequest, NextResponse } from 'next/server';
import {
  deleteUserByAdmin,
  hashPassword,
  requireAdmin,
  updateUserByAdmin,
} from '@/lib/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
  }

  let body: {
    name?: string;
    email?: string;
    role?: 'user' | 'admin';
    isActive?: boolean;
    password?: string;
  } | null = null;
  try {
    body = (await req.json()) as {
      name?: string;
      email?: string;
      role?: 'user' | 'admin';
      isActive?: boolean;
      password?: string;
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (id === auth.user.id && body?.role === 'user') {
    return NextResponse.json(
      { error: 'You cannot demote your own admin account.' },
      { status: 400 }
    );
  }
  if (id === auth.user.id && body?.isActive === false) {
    return NextResponse.json(
      { error: 'You cannot deactivate your own admin account.' },
      { status: 400 }
    );
  }

  const patch: {
    name?: string;
    email?: string;
    role?: 'user' | 'admin';
    isActive?: boolean;
    passwordHash?: string;
  } = {};

  if (body?.name !== undefined) {
    const name = String(body.name).trim();
    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: 'Name must be between 2 and 80 characters.' },
        { status: 400 }
      );
    }
    patch.name = name;
  }

  if (body?.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }
    patch.email = email;
  }

  if (body?.role !== undefined) {
    if (body.role !== 'user' && body.role !== 'admin') {
      return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
    }
    patch.role = body.role;
  }

  if (body?.isActive !== undefined) {
    patch.isActive = Boolean(body.isActive);
  }

  if (body?.password !== undefined && body.password !== '') {
    const password = String(body.password);
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters.' },
        { status: 400 }
      );
    }
    patch.passwordHash = hashPassword(password);
  }

  try {
    const updated = await updateUserByAdmin(id, patch);
    if (!updated) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === '23505') {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }
    console.error('PATCH /api/admin/users/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to update user.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
  }
  if (id === auth.user.id) {
    return NextResponse.json(
      { error: 'You cannot delete your own admin account.' },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteUserByAdmin(id);
    if (!deleted) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error('DELETE /api/admin/users/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to delete user.' },
      { status: 500 }
    );
  }
}
