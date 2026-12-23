import { NextRequest, NextResponse } from 'next/server';
import { del, list } from '@vercel/blob';
import { requireAdmin } from '@/lib/auth';
import {
  adminDeleteWarmCacheTournament,
  ensureSchema,
  getSqlClient,
  isDbConfigured,
} from '@/lib/db';
import { Tournament } from '@/types/tournament';

async function cleanupTournamentBlobs(id: string, photos: string[] | undefined) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;

  const urlsToDelete = new Set<string>();
  if (Array.isArray(photos)) {
    for (const url of photos) {
      if (typeof url === 'string' && url.includes('blob.vercel-storage.com')) {
        urlsToDelete.add(url);
      }
    }
  }

  for (const prefix of [`tournaments/${id}/`, `photos/${id}/`]) {
    try {
      let cursor: string | undefined;
      for (let page = 0; page < 10; page++) {
        const res = await list({ prefix, cursor, limit: 1000 });
        for (const item of res.blobs) {
          urlsToDelete.add(item.url);
        }
        if (!res.hasMore || !res.cursor) break;
        cursor = res.cursor;
      }
    } catch (err) {
      console.error(`Blob list cleanup error for prefix ${prefix}:`, err);
    }
  }

  if (urlsToDelete.size > 0) {
    try {
      await del(Array.from(urlsToDelete));
    } catch (err) {
      console.error(`Blob del cleanup error for tournament ${id}:`, err);
    }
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
    return NextResponse.json({ error: 'Tournament ID is required.' }, { status: 400 });
  }

  if (!isDbConfigured()) {
    const removed = adminDeleteWarmCacheTournament(id);
    if (!removed) {
      return NextResponse.json({ error: 'Tournament not found.' }, { status: 404 });
    }
    await cleanupTournamentBlobs(id, removed.photos);
    return NextResponse.json({ ok: true, id });
  }

  try {
    await ensureSchema();
    const sql = getSqlClient();
    const existingRows = await sql`
      SELECT user_id, data FROM tournaments
      WHERE id = ${id}
      LIMIT 1
    `;
    if (existingRows.length === 0) {
      return NextResponse.json({ error: 'Tournament not found.' }, { status: 404 });
    }
    const ownerId = existingRows[0].user_id as string;
    const data = existingRows[0].data as Tournament | undefined;

    await sql`DELETE FROM tournaments WHERE id = ${id}`;
    await sql`
      INSERT INTO deleted_tournaments (user_id, id)
      VALUES (${ownerId}, ${id})
      ON CONFLICT (user_id, id) DO NOTHING
    `;

    await cleanupTournamentBlobs(id, data?.photos);
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error('DELETE /api/admin/tournaments/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to delete tournament.' },
      { status: 500 }
    );
  }
}
