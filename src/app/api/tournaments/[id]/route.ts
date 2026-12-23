import { NextRequest, NextResponse } from 'next/server';
import { del, list } from '@vercel/blob';
import { getCurrentUser } from '@/lib/auth';
import {
  dbDeleteTournament,
  dbGetTournament,
  dbUpsertTournament,
  deleteWarmCacheTournament,
  getWarmCacheTournament,
  isDbConfigured,
  upsertWarmCacheTournament,
} from '@/lib/db';
import { Tournament } from '@/types/tournament';

async function deleteTournamentBlobs(id: string, existingPhotos?: string[]): Promise<void> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const urls = new Set<string>();

    for (const src of existingPhotos || []) {
      if (src.startsWith('https://') && src.includes('.blob.vercel-storage.com/')) {
        urls.add(src);
      }
    }

    if (safeId) {
      let cursor: string | undefined;
      for (let page = 0; page < 10; page++) {
        const res = await list({ prefix: `tournaments/${safeId}/`, cursor, limit: 1000 });
        for (const item of res.blobs) {
          urls.add(item.url);
        }
        if (!res.hasMore || !res.cursor) break;
        cursor = res.cursor;
      }
    }

    const allUrls = Array.from(urls);
    for (let i = 0; i < allUrls.length; i += 100) {
      await del(allUrls.slice(i, i + 100));
    }
  } catch (err) {
    console.error('Failed to clean up Vercel Blob files for tournament', id, err);
  }
}

export const dynamic = 'force-dynamic';

// Public read endpoint for spectator /live/[id] views.
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isDbConfigured()) {
    const cached = getWarmCacheTournament(id);
    return NextResponse.json(
      { configured: false, tournament: cached },
      { status: cached ? 200 : 404, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }
  try {
    const tournament = await dbGetTournament(id);
    if (!tournament) {
      return NextResponse.json(
        { configured: true, tournament: null },
        { status: 404, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }
    return NextResponse.json(
      { configured: true, tournament },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/tournaments/[id] error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to fetch tournament' },
      { status: 500, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  let body: { tournament?: Tournament; expectedUpdatedAt?: string } | null = null;
  try {
    body = (await req.json()) as { tournament?: Tournament; expectedUpdatedAt?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
  if (!body?.tournament || body.tournament.id !== id) {
    return NextResponse.json({ error: 'Invalid tournament payload' }, { status: 400 });
  }

  if (!isDbConfigured()) {
    const result = upsertWarmCacheTournament(user.id, body.tournament, body.expectedUpdatedAt);
    if (result.status === 'forbidden') {
      return NextResponse.json({ configured: false, error: 'Forbidden' }, { status: 403 });
    }
    if (result.status === 'deleted') {
      return NextResponse.json({ configured: false, saved: false, deleted: true });
    }
    if (result.status === 'conflict') {
      return NextResponse.json(
        { configured: false, conflict: true, tournament: result.serverTournament },
        { status: 409, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }
    return NextResponse.json({ configured: false, saved: true, fallback: 'memory' });
  }
  try {
    const result = await dbUpsertTournament(user.id, body.tournament, body.expectedUpdatedAt);
    if (result.status === 'forbidden') {
      return NextResponse.json({ configured: true, error: 'Forbidden' }, { status: 403 });
    }
    if (result.status === 'deleted') {
      return NextResponse.json({ configured: true, saved: false, deleted: true });
    }
    if (result.status === 'conflict') {
      return NextResponse.json(
        { configured: true, conflict: true, tournament: result.serverTournament },
        { status: 409, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }
    return NextResponse.json({ configured: true, saved: true });
  } catch (err) {
    console.error('PUT /api/tournaments/[id] error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to update tournament' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isDbConfigured()) {
    const existing = getWarmCacheTournament(id);
    const result = deleteWarmCacheTournament(user.id, id);
    if (result === 'forbidden') {
      return NextResponse.json({ configured: false, error: 'Forbidden' }, { status: 403 });
    }
    if (result === 'deleted') {
      await deleteTournamentBlobs(id, existing?.photos);
    }
    return NextResponse.json({ configured: false, deleted: result === 'deleted' });
  }
  try {
    const existing = await dbGetTournament(id);
    const result = await dbDeleteTournament(user.id, id);
    if (result === 'forbidden') {
      return NextResponse.json({ configured: true, error: 'Forbidden' }, { status: 403 });
    }
    if (result === 'deleted') {
      await deleteTournamentBlobs(id, existing?.photos);
    }
    return NextResponse.json({ configured: true, deleted: result === 'deleted' });
  } catch (err) {
    console.error('DELETE /api/tournaments/[id] error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to delete tournament' },
      { status: 500 }
    );
  }
}
