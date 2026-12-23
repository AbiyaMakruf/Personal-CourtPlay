import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import {
  dbListDeletedIds,
  dbListTournaments,
  dbUpsertTournament,
  isDbConfigured,
  listWarmCacheDeletedIds,
  listWarmCacheTournaments,
  upsertWarmCacheTournament,
} from '@/lib/db';
import { Tournament } from '@/types/tournament';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isDbConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        tournaments: listWarmCacheTournaments(user.id),
        deletedIds: listWarmCacheDeletedIds(user.id),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
  try {
    const [tournaments, deletedIds] = await Promise.all([
      dbListTournaments(user.id),
      dbListDeletedIds(user.id),
    ]);
    return NextResponse.json(
      { configured: true, tournaments, deletedIds },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('GET /api/tournaments error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to load tournaments from Neon' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { tournament?: Tournament } | null = null;
  try {
    body = (await req.json()) as { tournament?: Tournament };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
  if (!body?.tournament?.id) {
    return NextResponse.json({ error: 'Invalid tournament payload' }, { status: 400 });
  }

  if (!isDbConfigured()) {
    const result = upsertWarmCacheTournament(user.id, body.tournament);
    if (result.status === 'forbidden') {
      return NextResponse.json({ configured: false, error: 'Forbidden' }, { status: 403 });
    }
    if (result.status === 'deleted') {
      return NextResponse.json({ configured: false, saved: false, deleted: true });
    }
    return NextResponse.json({ configured: false, saved: true, fallback: 'memory' });
  }
  try {
    const result = await dbUpsertTournament(user.id, body.tournament);
    if (result.status === 'forbidden') {
      return NextResponse.json({ configured: true, error: 'Forbidden' }, { status: 403 });
    }
    if (result.status === 'deleted') {
      return NextResponse.json({ configured: true, saved: false, deleted: true });
    }
    return NextResponse.json({ configured: true, saved: true });
  } catch (err) {
    console.error('POST /api/tournaments error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to save tournament to Neon' },
      { status: 500 }
    );
  }
}
