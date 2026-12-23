import { NextResponse } from 'next/server';
import { listAllUsersWithStats, requireAdmin } from '@/lib/auth';
import {
  ensureSchema,
  getSqlClient,
  isDbConfigured,
  listAllWarmCacheTournaments,
} from '@/lib/db';
import { Tournament } from '@/types/tournament';

export const dynamic = 'force-dynamic';

function countFinishedMatches(t: Tournament): number {
  let count = 0;
  for (const r of t.rounds || []) {
    for (const m of r.matches || []) {
      if (m.finished) count++;
    }
  }
  return count;
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status }
    );
  }

  if (!isDbConfigured()) {
    const users = await listAllUsersWithStats();
    const tournaments = listAllWarmCacheTournaments();
    const now = Date.now();
    const d7 = now - 7 * 24 * 60 * 60 * 1000;
    const d30 = now - 30 * 24 * 60 * 60 * 1000;

    let totalMatchesFinished = 0;
    let totalPhotos = 0;
    let padelTournaments = 0;
    let badmintonTournaments = 0;

    for (const t of tournaments) {
      if ((t.sport || 'padel') === 'badminton') badmintonTournaments++;
      else padelTournaments++;
      totalMatchesFinished += countFinishedMatches(t);
      totalPhotos += Array.isArray(t.photos) ? t.photos.length : 0;
    }

    return NextResponse.json(
      {
        configured: false,
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.isActive).length,
        adminUsers: users.filter((u) => u.role === 'admin').length,
        totalTournaments: tournaments.length,
        padelTournaments,
        badmintonTournaments,
        totalMatchesFinished,
        totalPhotos,
        signups7d: users.filter((u) => Date.parse(u.createdAt) >= d7).length,
        signups30d: users.filter((u) => Date.parse(u.createdAt) >= d30).length,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    await ensureSchema();
    const sql = getSqlClient();

    const [userRow] = await sql`
      SELECT
        COUNT(*)::int AS total_users,
        COUNT(*) FILTER (WHERE is_active IS NOT FALSE)::int AS active_users,
        COUNT(*) FILTER (WHERE role = 'admin')::int AS admin_users,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days')::int AS signups_7d,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days')::int AS signups_30d
      FROM users
    `;

    const tournamentRows = await sql`
      SELECT sport, data FROM tournaments
    `;

    let padelTournaments = 0;
    let badmintonTournaments = 0;
    let totalMatchesFinished = 0;
    let totalPhotos = 0;

    for (const row of tournamentRows) {
      const sport = (row.sport as string) || 'padel';
      if (sport === 'badminton') badmintonTournaments++;
      else padelTournaments++;
      const t = row.data as Tournament;
      if (t) {
        totalMatchesFinished += countFinishedMatches(t);
        totalPhotos += Array.isArray(t.photos) ? t.photos.length : 0;
      }
    }

    return NextResponse.json(
      {
        configured: true,
        totalUsers: Number(userRow?.total_users || 0),
        activeUsers: Number(userRow?.active_users || 0),
        adminUsers: Number(userRow?.admin_users || 0),
        totalTournaments: tournamentRows.length,
        padelTournaments,
        badmintonTournaments,
        totalMatchesFinished,
        totalPhotos,
        signups7d: Number(userRow?.signups_7d || 0),
        signups30d: Number(userRow?.signups_30d || 0),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('GET /api/admin/overview error:', err);
    return NextResponse.json(
      { error: 'Failed to load admin overview.' },
      { status: 500 }
    );
  }
}
