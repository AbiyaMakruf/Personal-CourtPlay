import { NextRequest, NextResponse } from 'next/server';
import { ensureSchema, getSqlClient, isDbConfigured } from '@/lib/db';

async function listAliasesMap(): Promise<Record<string, string>> {
  await ensureSchema();
  const sql = getSqlClient();
  const rows = await sql`
    SELECT alias, canonical FROM player_aliases
    ORDER BY alias ASC
  `;
  const aliases: Record<string, string> = {};
  for (const r of rows) {
    const k = String(r.alias || '').trim().toLowerCase();
    const v = String(r.canonical || '').trim();
    if (k && v) aliases[k] = v;
  }
  return aliases;
}

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ configured: false, aliases: {} });
  }
  try {
    const aliases = await listAliasesMap();
    return NextResponse.json(
      { configured: true, aliases },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/aliases error:', err);
    return NextResponse.json({ configured: true, aliases: {}, error: 'failed' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json({ configured: false, aliases: {} });
  }
  try {
    const body = (await req.json()) as { alias?: string; canonical?: string };
    const rawAlias = String(body.alias || '').trim();
    const canonical = String(body.canonical || '').trim();
    const aliasKey = rawAlias.toLowerCase();
    const canonicalKey = canonical.toLowerCase();

    if (!aliasKey || !canonical || aliasKey === canonicalKey) {
      return NextResponse.json({ error: 'Invalid alias or canonical name' }, { status: 400 });
    }

    await ensureSchema();
    const sql = getSqlClient();

    // Flatten any existing aliases that pointed to aliasKey so chains stay 1-hop
    await sql`
      UPDATE player_aliases
      SET canonical = ${canonical}, updated_at = NOW()
      WHERE LOWER(canonical) = ${aliasKey}
    `;

    await sql`
      INSERT INTO player_aliases (alias, canonical, updated_at)
      VALUES (${aliasKey}, ${canonical}, NOW())
      ON CONFLICT (alias) DO UPDATE SET
        canonical = EXCLUDED.canonical,
        updated_at = NOW()
    `;

    const aliases = await listAliasesMap();
    return NextResponse.json({ configured: true, aliases });
  } catch (err) {
    console.error('PUT /api/aliases error:', err);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json({ configured: false, aliases: {} });
  }
  try {
    const body = (await req.json()) as { alias?: string };
    const aliasKey = String(body.alias || '').trim().toLowerCase();
    if (!aliasKey) {
      return NextResponse.json({ error: 'Missing alias' }, { status: 400 });
    }
    await ensureSchema();
    const sql = getSqlClient();
    await sql`DELETE FROM player_aliases WHERE alias = ${aliasKey}`;
    const aliases = await listAliasesMap();
    return NextResponse.json({ configured: true, aliases });
  } catch (err) {
    console.error('DELETE /api/aliases error:', err);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
