import { extractIndividualPlayerNames, isTeamBasedFormat } from '@/lib/matchmaker';
import { Tournament } from '@/types/tournament';

export type PlayerAliasMap = Record<string, string>;

export const PLAYER_ALIASES_STORAGE_KEY = 'courtplay_player_aliases';

export function resolveCanonicalName(rawName: string, aliases: PlayerAliasMap): string {
  let current = rawName.trim();
  const visited = new Set<string>();
  for (let hop = 0; hop < 5; hop++) {
    const key = current.toLowerCase();
    if (!key || visited.has(key)) break;
    visited.add(key);
    const mapped = aliases[key];
    if (!mapped || mapped.trim().toLowerCase() === key) break;
    current = mapped.trim();
  }
  return current;
}

export interface DuplicateSuggestion {
  alias: string;
  canonical: string;
}

export function detectDuplicateSuggestions(
  rawNames: string[],
  aliases: PlayerAliasMap
): DuplicateSuggestion[] {
  const canonicalDisplay = new Map<string, string>();
  for (const r of rawNames) {
    const resolved = resolveCanonicalName(r, aliases);
    const key = resolved.toLowerCase();
    if (key && !canonicalDisplay.has(key)) {
      canonicalDisplay.set(key, resolved);
    }
  }

  const names = Array.from(canonicalDisplay.values()).sort((a, b) => a.localeCompare(b));
  const suggestions: DuplicateSuggestion[] = [];
  const suggestedAliases = new Set<string>();

  for (let i = 0; i < names.length; i++) {
    const shortName = names[i];
    const shortLower = shortName.toLowerCase();
    const shortStripped = shortLower.replace(/\s+/g, '');
    const shortWords = shortLower.split(/\s+/).filter(Boolean);

    let bestMatch: string | null = null;
    for (let j = 0; j < names.length; j++) {
      if (i === j) continue;
      const longName = names[j];
      const longLower = longName.toLowerCase();
      if (longName.length <= shortName.length) continue;

      const longStripped = longLower.replace(/\s+/g, '');
      const longWords = longLower.split(/\s+/).filter(Boolean);

      const isSpaceVariant = shortStripped === longStripped;
      const isFirstNameMatch =
        shortWords.length === 1 &&
        shortLower.length >= 3 &&
        longWords.length >= 2 &&
        longWords[0] === shortLower;

      if (isSpaceVariant || isFirstNameMatch) {
        bestMatch = longName;
        break;
      }
    }

    if (bestMatch && !suggestedAliases.has(shortLower)) {
      suggestedAliases.add(shortLower);
      suggestions.push({ alias: shortName, canonical: bestMatch });
      if (suggestions.length >= 8) break;
    }
  }

  return suggestions;
}

export interface PartnerRivalSummary {
  key: string;
  name: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  winRate: number;
  rivalWinRate: number;
}

export interface SessionFormEntry {
  tournamentId: string;
  tournamentName: string;
  date: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  winRate: number;
  pointDiff: number;
}

export type FormTrendDirection = 'up' | 'steady' | 'down' | 'new';

export interface EnhancedPlayerStat {
  key: string;
  name: string;
  sessions: number;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  days: number[];
  hours: number[];
  courts: Record<string, number>;
  locations: Record<string, number>;
  // #4 Retention
  firstSeenMs: number | null;
  lastSeenMs: number | null;
  daysSinceLastPlayed: number | null;
  // #6 Cross-Tournament Chemistry
  bestPartner: PartnerRivalSummary | null;
  mostFrequentPartner: PartnerRivalSummary | null;
  toughestRival: PartnerRivalSummary | null;
  // #7 Form Trend & Consistency (last 5 sessions with matches > 0)
  recentForm: SessionFormEntry[];
  formTrend: FormTrendDirection;
  consistencyScore: number | null;
}

export interface TopDuoEntry {
  pairKey: string;
  playerA: string;
  playerB: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  winRate: number;
}

export interface RetentionSummary {
  totalPlayers: number;
  repeatPlayers: number;
  retentionRate: number;
  newLast30d: number;
  activeLast30d: number;
  missYouList: EnhancedPlayerStat[];
}

export interface FullPlayerAnalyticsResult {
  players: EnhancedPlayerStat[];
  courts: Record<string, { matches: number; tournaments: Set<string> }>;
  locations: Record<string, number>;
  formats: Record<string, number>;
  days: number[];
  hours: number[];
  months: Record<string, number>;
  totalMatches: number;
  avgPlayers: number;
  retention: RetentionSummary;
  topDuos: TopDuoEntry[];
  rawDistinctNames: string[];
}

interface InternalPairAcc {
  key: string;
  name: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
}

interface InternalPlayerAcc {
  key: string;
  name: string;
  sessions: number;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  days: number[];
  hours: number[];
  courts: Record<string, number>;
  locations: Record<string, number>;
  firstSeenMs: number | null;
  lastSeenMs: number | null;
  partners: Map<string, InternalPairAcc>;
  opponents: Map<string, InternalPairAcc>;
  sessionForms: SessionFormEntry[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeFullPlayerAnalytics(
  tournaments: Tournament[],
  aliases: PlayerAliasMap = {},
  nowMs: number = Date.now()
): FullPlayerAnalyticsResult {
  const players = new Map<string, InternalPlayerAcc>();
  const courts: Record<string, { matches: number; tournaments: Set<string> }> = {};
  const locations: Record<string, number> = {};
  const formats: Record<string, number> = {};
  const days = Array(7).fill(0) as number[];
  const hours = Array(24).fill(0) as number[];
  const months: Record<string, number> = {};
  const rawNamesMap = new Map<string, string>();
  const globalDuos = new Map<
    string,
    { playerA: string; playerB: string; matches: number; wins: number; losses: number; ties: number }
  >();

  let totalMatches = 0;
  let totalPlayerSlots = 0;

  // Sort chronologically (oldest -> newest) so session form trends are ordered cleanly
  const chronological = [...tournaments].sort((a, b) => {
    const ta = new Date(a.date).getTime();
    const tb = new Date(b.date).getTime();
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
    if (Number.isNaN(ta)) return -1;
    if (Number.isNaN(tb)) return 1;
    return ta - tb;
  });

  for (const t of chronological) {
    const d = new Date(t.date);
    const tsMs = d.getTime();
    const valid = !Number.isNaN(tsMs);
    const day = valid ? d.getDay() : -1;
    const hour = valid ? d.getHours() : -1;
    if (valid) {
      days[day]++;
      hours[hour]++;
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months[mk] = (months[mk] || 0) + 1;
    }
    formats[t.format] = (formats[t.format] || 0) + 1;
    if (t.location) locations[t.location] = (locations[t.location] || 0) + 1;

    const byId = new Map<string, InternalPlayerAcc[]>();
    const teamFmt = isTeamBasedFormat(t);
    const seenInSession = new Set<string>();
    const perSessionMatchAcc = new Map<
      string,
      { matches: number; wins: number; losses: number; ties: number; pointDiff: number }
    >();

    for (const p of t.participants) {
      const memberNames = extractIndividualPlayerNames(p, teamFmt);
      const linkedStats: InternalPlayerAcc[] = [];

      for (const rawName of memberNames) {
        const cleanRaw = rawName.trim();
        if (!cleanRaw) continue;
        const rawKey = cleanRaw.toLowerCase();
        if (!rawNamesMap.has(rawKey)) rawNamesMap.set(rawKey, cleanRaw);

        const canonical = resolveCanonicalName(cleanRaw, aliases);
        const key = canonical.toLowerCase();
        if (!key) continue;

        let ps = players.get(key);
        if (!ps) {
          ps = {
            key,
            name: canonical,
            sessions: 0,
            matches: 0,
            wins: 0,
            losses: 0,
            ties: 0,
            pointsFor: 0,
            pointsAgainst: 0,
            days: Array(7).fill(0),
            hours: Array(24).fill(0),
            courts: {},
            locations: {},
            firstSeenMs: null,
            lastSeenMs: null,
            partners: new Map(),
            opponents: new Map(),
            sessionForms: [],
          };
          players.set(key, ps);
        }

        if (!seenInSession.has(key)) {
          seenInSession.add(key);
          ps.sessions++;
          totalPlayerSlots++;
          if (valid) {
            ps.days[day]++;
            ps.hours[hour]++;
            ps.firstSeenMs = ps.firstSeenMs === null ? tsMs : Math.min(ps.firstSeenMs, tsMs);
            ps.lastSeenMs = ps.lastSeenMs === null ? tsMs : Math.max(ps.lastSeenMs, tsMs);
          }
          if (t.location) ps.locations[t.location] = (ps.locations[t.location] || 0) + 1;
        }
        linkedStats.push(ps);
      }

      if (linkedStats.length > 0) {
        byId.set(p.id, linkedStats);
      }
    }

    const resolveSideMembers = (ids: string[]): InternalPlayerAcc[] => {
      const seen = new Set<string>();
      const out: InternalPlayerAcc[] = [];
      for (const id of ids) {
        const list = byId.get(id);
        if (!list) continue;
        for (const ps of list) {
          if (!seen.has(ps.key)) {
            seen.add(ps.key);
            out.push(ps);
          }
        }
      }
      return out;
    };

    const recordPair = (
      map: Map<string, InternalPairAcc>,
      other: InternalPlayerAcc,
      won: boolean,
      lost: boolean,
      tied: boolean
    ) => {
      let acc = map.get(other.key);
      if (!acc) {
        acc = { key: other.key, name: other.name, matches: 0, wins: 0, losses: 0, ties: 0 };
        map.set(other.key, acc);
      }
      acc.matches++;
      if (won) acc.wins++;
      else if (lost) acc.losses++;
      else if (tied) acc.ties++;
    };

    for (const r of t.rounds) {
      for (const m of r.matches) {
        if (!m.finished) continue;
        totalMatches++;
        const cn = m.courtName || `Court ${m.courtIndex + 1}`;
        if (!courts[cn]) courts[cn] = { matches: 0, tournaments: new Set() };
        courts[cn].matches++;
        courts[cn].tournaments.add(t.id);

        const sideAPlayers = resolveSideMembers(m.sideA);
        const sideBPlayers = resolveSideMembers(m.sideB);

        const applySide = (
          teammates: InternalPlayerAcc[],
          opponentsList: InternalPlayerAcc[],
          mine: number,
          theirs: number
        ) => {
          const won = mine > theirs;
          const lost = mine < theirs;
          const tied = mine === theirs;

          for (const ps of teammates) {
            ps.matches++;
            ps.pointsFor += mine;
            ps.pointsAgainst += theirs;
            ps.courts[cn] = (ps.courts[cn] || 0) + 1;
            if (won) ps.wins++;
            else if (lost) ps.losses++;
            else ps.ties++;

            let sf = perSessionMatchAcc.get(ps.key);
            if (!sf) {
              sf = { matches: 0, wins: 0, losses: 0, ties: 0, pointDiff: 0 };
              perSessionMatchAcc.set(ps.key, sf);
            }
            sf.matches++;
            sf.pointDiff += mine - theirs;
            if (won) sf.wins++;
            else if (lost) sf.losses++;
            else sf.ties++;

            for (const mate of teammates) {
              if (mate.key === ps.key) continue;
              recordPair(ps.partners, mate, won, lost, tied);
            }
            for (const opp of opponentsList) {
              if (opp.key === ps.key) continue;
              recordPair(ps.opponents, opp, won, lost, tied);
            }
          }

          // Community-wide duo tracking (unordered pair on same side)
          for (let i = 0; i < teammates.length; i++) {
            for (let j = i + 1; j < teammates.length; j++) {
              const a = teammates[i];
              const b = teammates[j];
              const [first, second] = a.key < b.key ? [a, b] : [b, a];
              const duoKey = `${first.key}||${second.key}`;
              let duo = globalDuos.get(duoKey);
              if (!duo) {
                duo = {
                  playerA: first.name,
                  playerB: second.name,
                  matches: 0,
                  wins: 0,
                  losses: 0,
                  ties: 0,
                };
                globalDuos.set(duoKey, duo);
              }
              duo.matches++;
              if (won) duo.wins++;
              else if (lost) duo.losses++;
              else duo.ties++;
            }
          }
        };

        applySide(sideAPlayers, sideBPlayers, m.scoreA, m.scoreB);
        applySide(sideBPlayers, sideAPlayers, m.scoreB, m.scoreA);
      }
    }

    // Push session form snapshot for players who completed >= 1 match
    for (const [key, sf] of perSessionMatchAcc.entries()) {
      if (sf.matches === 0) continue;
      const ps = players.get(key);
      if (!ps) continue;
      ps.sessionForms.push({
        tournamentId: t.id,
        tournamentName: t.name,
        date: t.date,
        matches: sf.matches,
        wins: sf.wins,
        losses: sf.losses,
        ties: sf.ties,
        winRate: Math.round((sf.wins / sf.matches) * 100),
        pointDiff: sf.pointDiff,
      });
    }
  }

  const toSummary = (acc: InternalPairAcc): PartnerRivalSummary => ({
    key: acc.key,
    name: acc.name,
    matches: acc.matches,
    wins: acc.wins,
    losses: acc.losses,
    ties: acc.ties,
    winRate: acc.matches > 0 ? Math.round((acc.wins / acc.matches) * 100) : 0,
    rivalWinRate: acc.matches > 0 ? Math.round((acc.losses / acc.matches) * 100) : 0,
  });

  const enhancedPlayers: EnhancedPlayerStat[] = Array.from(players.values()).map((ps) => {
    const daysSinceLastPlayed =
      ps.lastSeenMs !== null ? Math.max(0, Math.floor((nowMs - ps.lastSeenMs) / DAY_MS)) : null;

    // #6 Partner & Rival summaries
    const partnerList = Array.from(ps.partners.values()).map(toSummary);
    const qualifiedPartners = partnerList.filter((x) => x.matches >= 2);
    const partnerPool = qualifiedPartners.length > 0 ? qualifiedPartners : partnerList;

    const bestPartner =
      partnerPool.length > 0
        ? [...partnerPool].sort(
            (a, b) =>
              b.wins / b.matches - a.wins / a.matches ||
              b.wins - a.wins ||
              b.matches - a.matches
          )[0]
        : null;

    const mostFrequentPartner =
      partnerList.length > 0
        ? [...partnerList].sort((a, b) => b.matches - a.matches || b.wins - a.wins)[0]
        : null;

    const oppList = Array.from(ps.opponents.values()).map(toSummary);
    const qualifiedOpps = oppList.filter((x) => x.matches >= 2);
    const oppPool = qualifiedOpps.length > 0 ? qualifiedOpps : oppList;
    const toughestRival =
      oppPool.length > 0
        ? [...oppPool].sort(
            (a, b) =>
              b.losses / b.matches - a.losses / a.matches ||
              b.losses - a.losses ||
              b.matches - a.matches
          )[0]
        : null;

    // #7 Form Trend & Consistency Score (last 5 sessions)
    const recentForm = ps.sessionForms.slice(-5);
    let formTrend: FormTrendDirection = 'new';
    let consistencyScore: number | null = null;

    if (recentForm.length >= 2) {
      const mid = Math.floor(recentForm.length / 2);
      const older = recentForm.slice(0, mid);
      const newer = recentForm.slice(mid);
      const avgOlder = older.reduce((s, x) => s + x.winRate, 0) / older.length;
      const avgNewer = newer.reduce((s, x) => s + x.winRate, 0) / newer.length;
      const diff = avgNewer - avgOlder;
      formTrend = diff >= 8 ? 'up' : diff <= -8 ? 'down' : 'steady';

      const mean = recentForm.reduce((s, x) => s + x.winRate, 0) / recentForm.length;
      const variance =
        recentForm.reduce((s, x) => s + (x.winRate - mean) ** 2, 0) / recentForm.length;
      const stdDev = Math.sqrt(variance);
      consistencyScore = Math.round(Math.max(0, Math.min(100, 100 - stdDev * 1.5)));
    }

    return {
      key: ps.key,
      name: ps.name,
      sessions: ps.sessions,
      matches: ps.matches,
      wins: ps.wins,
      losses: ps.losses,
      ties: ps.ties,
      pointsFor: ps.pointsFor,
      pointsAgainst: ps.pointsAgainst,
      days: ps.days,
      hours: ps.hours,
      courts: ps.courts,
      locations: ps.locations,
      firstSeenMs: ps.firstSeenMs,
      lastSeenMs: ps.lastSeenMs,
      daysSinceLastPlayed,
      bestPartner,
      mostFrequentPartner,
      toughestRival,
      recentForm,
      formTrend,
      consistencyScore,
    };
  });

  // #4 Retention & Miss You List
  const totalPlayers = enhancedPlayers.length;
  const repeatPlayers = enhancedPlayers.filter((p) => p.sessions >= 2).length;
  const retentionRate = totalPlayers > 0 ? Math.round((repeatPlayers / totalPlayers) * 100) : 0;
  const thirtyDaysAgoMs = nowMs - 30 * DAY_MS;
  const newLast30d = enhancedPlayers.filter(
    (p) => p.firstSeenMs !== null && p.firstSeenMs >= thirtyDaysAgoMs
  ).length;
  const activeLast30d = enhancedPlayers.filter(
    (p) => p.lastSeenMs !== null && p.lastSeenMs >= thirtyDaysAgoMs
  ).length;
  const missYouList = enhancedPlayers
    .filter(
      (p) =>
        p.sessions >= 2 &&
        p.daysSinceLastPlayed !== null &&
        p.daysSinceLastPlayed > 30
    )
    .sort(
      (a, b) =>
        b.sessions - a.sessions ||
        (b.daysSinceLastPlayed ?? 0) - (a.daysSinceLastPlayed ?? 0)
    );

  // #6 Community Top Duos
  const allDuos: TopDuoEntry[] = Array.from(globalDuos.entries()).map(([pairKey, d]) => ({
    pairKey,
    playerA: d.playerA,
    playerB: d.playerB,
    matches: d.matches,
    wins: d.wins,
    losses: d.losses,
    ties: d.ties,
    winRate: d.matches > 0 ? Math.round((d.wins / d.matches) * 100) : 0,
  }));
  const qualifiedDuos = allDuos.filter((d) => d.matches >= 2);
  const duoPool = qualifiedDuos.length > 0 ? qualifiedDuos : allDuos;
  const topDuos = duoPool
    .sort(
      (a, b) =>
        b.wins / b.matches - a.wins / a.matches ||
        b.wins - a.wins ||
        b.matches - a.matches
    )
    .slice(0, 5);

  const rawDistinctNames = Array.from(rawNamesMap.values()).sort((a, b) => a.localeCompare(b));

  return {
    players: enhancedPlayers,
    courts,
    locations,
    formats,
    days,
    hours,
    months,
    totalMatches,
    avgPlayers: tournaments.length ? totalPlayerSlots / tournaments.length : 0,
    retention: {
      totalPlayers,
      repeatPlayers,
      retentionRate,
      newLast30d,
      activeLast30d,
      missYouList,
    },
    topDuos,
    rawDistinctNames,
  };
}
