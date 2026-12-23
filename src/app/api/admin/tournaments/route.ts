import { NextRequest, NextResponse } from 'next/server';
import { listAllUsersWithStats, requireAdmin } from '@/lib/auth';
import {
  ensureSchema,
  getSqlClient,
  isDbConfigured,
  listAllWarmCacheTournaments,
} from '@/lib/db';
import { Tournament } from '@/types/tournament';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status }
    );
  }

  const { searchParams } = new URL(req.url);
  const sportParam = searchParams.get('sport') || 'all';
  const sportFilter: 'all' | 'padel' | 'badminton' =
    sportParam === 'padel' || sportParam === 'badminton' ? sportParam : 'all';
  const q = (searchParams.get('q') || '').trim().toLowerCase();

  if (!isDbConfigured()) {
    const users = await listAllUsersWithStats();
    const userMap = new Map(users.map((u) => [u.id, u]));
    const list = listAllWarmCacheTournaments()
      .map((t) => {
        const owner = t.ownerId ? userMap.get(t.ownerId) : undefined;
        return {
          id: t.id,
          name: t.name,
          sport: (t.sport || 'padel') as 'padel' | 'badminton',
          format: t.format,
          status: t.status,
          date: t.date,
          location: t.location || '',
          ownerId: t.ownerId || '',
          ownerName: owner?.name || 'Unknown',
          ownerEmail: owner?.email || '',
          participantCount: Array.isArray(t.participants) ? t.participants.length : 0,
          photoCount: Array.isArray(t.photos) ? t.photos.length : 0,
        };
      })
      .filter((t) => {
        if (sportFilter !== 'all' && t.sport !== sportFilter) return false;
        if (
          q &&
          !t.name.toLowerCase().includes(q) &&
          !t.ownerName.toLowerCase().includes(q) &&
          !t.ownerEmail.toLowerCase().includes(q) &&
          !t.location.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });

    return NextResponse.json(
      { tournaments: list },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    await ensureSchema();
    const sql = getSqlClient();
    const rows = await sql`
      SELECT
        t.id,
        t.user_id,
        t.sport,
        t.data,
        u.name AS owner_name,
        u.email AS owner_email
      FROM tournaments t
      LEFT JOIN users u ON u.id = t.user_id
      ORDER BY t.updated_at DESC
    `;

    const tournaments = rows
      .map((r) => {
        const data = (r.data || {}) as Tournament;
        const sport: 'padel' | 'badminton' =
          (r.sport || data.sport) === 'badminton' ? 'badminton' : 'padel';
        return {
          id: r.id as string,
          name: data.name || 'Untitled',
          sport,
          format: data.format || 'americano',
          status: data.status || 'active',
          date: data.date || '',
          location: data.location || '',
          ownerId: (r.user_id as string) || '',
          ownerName: (r.owner_name as string) || 'Unknown',
          ownerEmail: (r.owner_email as string) || '',
          participantCount: Array.isArray(data.participants) ? data.participants.length : 0,
          photoCount: Array.isArray(data.photos) ? data.photos.length : 0,
        };
      })
      .filter((t) => {
        if (sportFilter !== 'all' && t.sport !== sportFilter) return false;
        if (
          q &&
          !t.name.toLowerCase().includes(q) &&
          !t.ownerName.toLowerCase().includes(q) &&
          !t.ownerEmail.toLowerCase().includes(q) &&
          !t.location.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });

    return NextResponse.json(
      { tournaments },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('GET /api/admin/tournaments error:', err);
    return NextResponse.json(
      { error: 'Failed to load tournaments.' },
      { status: 500 }
    );
  }
}
