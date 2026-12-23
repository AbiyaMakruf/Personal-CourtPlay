'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Edit3,
  Info,
  MapPin,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import SelectField from '@/components/SelectField';
import MatchTypePicker from '@/components/MatchTypePicker';
import AssignTeamsModal from '@/components/AssignTeamsModal';
import { useApp } from '@/context/AppContext';
import { generateShortCode } from '@/lib/storage';
import {
  AmericanoCourtUsage,
  AmericanoRoundsMode,
  GroupDefinition,
  InitialPlayerOrder,
  KnockoutMode,
  MexicanoPairingMode,
  NormalScoringRule,
  Participant,
  ScoringType,
  SortLeaderboardBy,
  TiebreakingRule,
  Tournament,
  TournamentFormatId,
} from '@/types/tournament';
import {
  estimateAmericanoFullPlan,
  generateRounds,
  getFormatDef,
  getRecommendedRoundCount,
  isAmericanoFamilyFormat,
  uid,
} from '@/lib/matchmaker';

type BadmintonPresetId = 'bwf_bo3' | 'bwf_single_21' | 'bwf_single_30' | 'bwf_single_15';

const BADMINTON_PRESETS: {
  id: BadmintonPresetId;
  labelEn: string;
  labelId: string;
  descEn: string;
  descId: string;
  scoringType: ScoringType;
  targetPoints: number;
  defaultDeuce: boolean;
  maxCap: number;
  bestOf: 1 | 3;
}[] = [
  {
    id: 'bwf_bo3',
    labelEn: 'BWF 21 (Best of 3 Games)',
    labelId: 'BWF 21 (Best of 3 Game)',
    descEn: 'Official BWF standard. First to 21, 2-pt deuce, cap 30, 11-pt interval.',
    descId: 'Standar resmi BWF. Target 21 poin, deuce selisih 2, cap 30, interval 11.',
    scoringType: 'games_sets',
    targetPoints: 21,
    defaultDeuce: true,
    maxCap: 30,
    bestOf: 3,
  },
  {
    id: 'bwf_single_21',
    labelEn: 'Single Game 21',
    labelId: 'Single Game 21 Poin',
    descEn: '1 game to 21 rally points. Deuce (cap 30) optional.',
    descId: '1 game sampai 21 poin rally. Opsi deuce (cap 30) bisa diatur.',
    scoringType: 'points',
    targetPoints: 21,
    defaultDeuce: true,
    maxCap: 30,
    bestOf: 1,
  },
  {
    id: 'bwf_single_30',
    labelEn: 'Mabar 30 Poin',
    labelId: 'Mabar 30 Poin',
    descEn: 'Popular Indonesian club format. 1 game straight to 30, no deuce.',
    descId: 'Format favorit mabar Indonesia. 1 game langsung ke 30 tanpa deuce.',
    scoringType: 'points',
    targetPoints: 30,
    defaultDeuce: false,
    maxCap: 30,
    bestOf: 1,
  },
  {
    id: 'bwf_single_15',
    labelEn: 'Quick 15 Poin',
    labelId: 'Quick 15 Poin',
    descEn: 'Fast rotation game to 15 rally points.',
    descId: 'Game cepat untuk rotasi padat, target 15 poin rally.',
    scoringType: 'points',
    targetPoints: 15,
    defaultDeuce: false,
    maxCap: 21,
    bestOf: 1,
  },
];

function CreateTournamentForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addTournament, profile, haptic, settings } = useApp();
  const isId = settings.language === 'id';
  const isBadminton = searchParams.get('sport') === 'badminton';

  const [name, setName] = useState(
    isBadminton ? 'Badminton Mabar Session' : 'CourtPlay Session'
  );
  const [format, setFormat] = useState<TournamentFormatId>('americano');
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [location, setLocation] = useState('');
  const [courtCount, setCourtCount] = useState(2);
  const [badmintonPreset, setBadmintonPreset] = useState<BadmintonPresetId>('bwf_bo3');
  const [badmintonDeuce21, setBadmintonDeuce21] = useState<boolean>(true);
  const [scoringType, setScoringType] = useState<ScoringType>(
    isBadminton ? 'games_sets' : 'points'
  );
  const [pointsPerMatch, setPointsPerMatch] = useState<number | 'unlimited'>(21);
  const [normalScoringRule, setNormalScoringRule] = useState<NormalScoringRule>({
    mode: 'first_to',
    target: 4,
  });
  const [matchResultPoints, setMatchResultPoints] = useState({ win: 3, draw: 1, loss: 0 });
  const [setsPerMatch, setSetsPerMatch] = useState(3);

  // Participants (empty by default so organizer doesn't have to delete sample names)
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<'M' | 'F'>('M');
  const [newClub, setNewClub] = useState<'A' | 'B'>('A');
  const [clubNames, setClubNames] = useState({ A: 'MC Club A', B: 'MC Club B' });

  // Group Stage groups (unlimited in PRO)
  const [groups, setGroups] = useState<GroupDefinition[]>([
    { id: 'grp_a', name: 'Group A', qualifiersCount: 2 },
    { id: 'grp_b', name: 'Group B', qualifiersCount: 2 },
  ]);
  const [selectedGroupId, setSelectedGroupId] = useState('grp_a');

  // Reclub / Bulk Import modal
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showTiebreakInfo, setShowTiebreakInfo] = useState(false);
  const [showMexicanoInfo, setShowMexicanoInfo] = useState(false);
  const [importTab, setImportTab] = useState<'reclub' | 'text'>('reclub');
  const [bulkText, setBulkText] = useState('');
  const [reclubInput, setReclubInput] = useState('');
  const [reclubLoading, setReclubLoading] = useState(false);
  const [reclubError, setReclubError] = useState('');
  const [reclubResult, setReclubResult] = useState<{
    title: string;
    confirmed: string[];
    waitlist: string[];
  } | null>(null);
  const [includeWaitlist, setIncludeWaitlist] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState('');
  const [pendingAssignPlayers, setPendingAssignPlayers] = useState<string[] | null>(null);
  const [pendingAssignMode, setPendingAssignMode] = useState<'replace' | 'append'>('replace');
  const [editingParticipant, setEditingParticipant] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [pendingModeSwitch, setPendingModeSwitch] = useState<{
    nextFormat?: TournamentFormatId;
    nextCustomType?: 'players' | 'teams';
    toTeam: boolean;
  } | null>(null);

  // Format-specific settings
  const [mixGroupDisplay, setMixGroupDisplay] = useState<'gender' | 'group'>('gender');
  const [mexicanoPairing, setMexicanoPairing] = useState<MexicanoPairingMode>('smart');
  const [americanoRoundsMode, setAmericanoRoundsMode] = useState<AmericanoRoundsMode>('full');
  const [americanoCourtUsage, setAmericanoCourtUsage] =
    useState<AmericanoCourtUsage>('fill_all');
  const [kothCourtPoints, setKothCourtPoints] = useState<number[]>([3, 2, 1]);
  const [kothStartRound, setKothStartRound] = useState(1);
  const [kothEliminationCount, setKothEliminationCount] = useState(0);
  const [knockoutMode, setKnockoutMode] = useState<KnockoutMode>('single');
  const [diffScoringPerRound, setDiffScoringPerRound] = useState(false);
  const [qualifiersPerGroup, setQualifiersPerGroup] = useState(2);
  const [diffQualifiersPerGroup, setDiffQualifiersPerGroup] = useState(false);
  const [wildcardsCount, setWildcardsCount] = useState(0);
  const [includeThirdPlace, setIncludeThirdPlace] = useState(false);
  const [customParticipantType, setCustomParticipantType] = useState<'players' | 'teams'>(
    'players'
  );
  const [showBracketPreview, setShowBracketPreview] = useState(false);

  // Advanced Settings Accordion
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [sortLeaderboardBy, setSortLeaderboardBy] = useState<SortLeaderboardBy>(
    isBadminton ? 'wins' : 'points'
  );
  const [tiebreakingRule, setTiebreakingRule] = useState<TiebreakingRule>('allow_tied');
  const [initialPlayerOrder, setInitialPlayerOrder] =
    useState<InitialPlayerOrder>('randomize');
  const [hidePublicLeaderboard, setHidePublicLeaderboard] = useState(false);
  const [disableCompensationPoints, setDisableCompensationPoints] = useState(false);
  const [reduceMatchesForLatePlayers, setReduceMatchesForLatePlayers] = useState(false);

  const [alertModal, setAlertModal] = useState<{ title: string; message: string } | null>(
    null
  );

  const computeIsTeamMode = (fmt: TournamentFormatId, customType: 'players' | 'teams') =>
    getFormatDef(fmt).isTeam ||
    ((fmt === 'custom' || fmt === 'club_custom') && customType === 'teams');

  const formatDef = useMemo(() => getFormatDef(format), [format]);
  const isTeamMode = computeIsTeamMode(format, customParticipantType);
  const showAmericanoSettings = isAmericanoFamilyFormat(format);
  const playersPerCourt = isTeamMode || formatDef.isSingle ? 2 : 4;
  const minRequiredPlayers = formatDef.hasCourts
    ? Math.max(formatDef.minParticipants, courtCount * playersPerCourt)
    : formatDef.minParticipants;

  const americanoPlan = useMemo(() => {
    const active = participants.filter(
      (p) => p.attendance !== 'inactive' && p.attendance !== 'left'
    );
    const effectiveCount = Math.max(active.length, minRequiredPlayers);
    return estimateAmericanoFullPlan(format, effectiveCount, courtCount, americanoCourtUsage, {
      clubACount: active.filter((p) => p.club === 'A').length,
      clubBCount: active.filter((p) => p.club === 'B').length,
      maleCount: active.filter((p) => p.gender === 'M').length,
      femaleCount: active.filter((p) => p.gender === 'F').length,
    });
  }, [participants, minRequiredPlayers, format, courtCount, americanoCourtUsage]);

  const requestFormatChange = (nextFormat: TournamentFormatId) => {
    const nextIsTeam = computeIsTeamMode(nextFormat, customParticipantType);
    if (participants.length > 0 && nextIsTeam !== isTeamMode) {
      setPendingModeSwitch({ nextFormat, toTeam: nextIsTeam });
      return;
    }
    setFormat(nextFormat);
  };

  const requestCustomTypeChange = (nextType: 'players' | 'teams') => {
    const nextIsTeam = computeIsTeamMode(format, nextType);
    if (participants.length > 0 && nextIsTeam !== isTeamMode) {
      setPendingModeSwitch({ nextCustomType: nextType, toTeam: nextIsTeam });
      return;
    }
    setCustomParticipantType(nextType);
  };

  const syncKothPoints = (nextCourts: number) => {
    setKothCourtPoints(
      Array.from({ length: nextCourts }, (_, idx) => Math.max(1, nextCourts - idx))
    );
  };

  const handleAddParticipant = () => {
    if (!newName.trim()) return;
    haptic();
    const isGuestDefault =
      formatDef.supportsGuest && !participants.some((p) => p.isGuest);

    const added: Participant = {
      id: uid('p'),
      name: newName.trim(),
      gender: newGender,
      club: newClub,
      groupId: format === 'group_stage' ? selectedGroupId : undefined,
      isGuest: isGuestDefault,
      attendance: 'active',
    };
    setParticipants([...participants, added]);
    setNewName('');
    setAlertModal(null);
  };

  const handleBulkImport = () => {
    const lines = bulkText
      .split(/\r?\n|,/)
      .map((s) => s.replace(/^\d+[\.\)]\s*/, '').trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    haptic();
    if (isTeamMode) {
      setPendingAssignPlayers(lines);
      setPendingAssignMode('append');
      setShowBulkModal(false);
      return;
    }
    const imported: Participant[] = lines.map((line, i) => ({
      id: uid('p'),
      name: line,
      gender: i % 2 === 0 ? 'M' : 'F',
      club: i % 2 === 0 ? 'A' : 'B',
      groupId:
        format === 'group_stage'
          ? groups[i % groups.length]?.id || groups[0]?.id
          : undefined,
      attendance: 'active',
    }));
    setParticipants([...participants, ...imported]);
    setBulkText('');
    setShowBulkModal(false);
    setAlertModal(null);
  };

  const fillQuickSample = () => {
    haptic();
    const count = isTeamMode ? 4 : 8;
    const sampleNames = isTeamMode
      ? ['Garuda Pair', 'Burgundy Aces', 'Gold Smashers', 'Net Kings', 'Padel Legends', 'Court Masters']
      : ['Alice', 'Bob', 'Charlie', 'Diana', 'Evan', 'Fiona', 'Gavin', 'Hana'];
    const generated: Participant[] = sampleNames.slice(0, count).map((n, i) => ({
      id: uid('p'),
      name: n,
      gender: i % 2 === 0 ? 'F' : 'M',
      club: i % 2 === 0 ? 'A' : 'B',
      groupId:
        format === 'group_stage'
          ? groups[i % groups.length]?.id
          : undefined,
      isGuest: formatDef.supportsGuest && i === 0,
      attendance: 'active',
    }));
    setParticipants(generated);
    setAlertModal(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setAlertModal({
        title: isId ? 'Nama Turnamen Kosong' : 'Missing Tournament Name',
        message: isId
          ? 'Silakan masukkan nama turnamen terlebih dahulu.'
          : 'Please enter a tournament name first.',
      });
      return;
    }
    const unitLabel = isTeamMode
      ? isId
        ? 'tim'
        : 'teams'
      : isId
      ? 'pemain'
      : 'players';
    if (participants.length < minRequiredPlayers) {
      setAlertModal({
        title: isId ? 'Jumlah Peserta Kurang' : 'Not Enough Participants',
        message: formatDef.hasCourts
          ? isId
            ? `Untuk ${courtCount} lapangan pada format ${formatDef.name}, dibutuhkan minimal ${minRequiredPlayers} ${unitLabel} (${playersPerCourt} ${unitLabel} per lapangan). Saat ini baru ada ${participants.length} ${unitLabel}.`
            : `For ${courtCount} ${courtCount === 1 ? 'court' : 'courts'} in ${formatDef.name}, at least ${minRequiredPlayers} ${unitLabel} (${playersPerCourt} per court) are required. Currently only ${participants.length} added.`
          : isId
          ? `Format ${formatDef.name} membutuhkan minimal ${minRequiredPlayers} ${unitLabel}. Saat ini baru ada ${participants.length} ${unitLabel}.`
          : `${formatDef.name} requires at least ${minRequiredPlayers} ${unitLabel}. Currently only ${participants.length} added.`,
      });
      return;
    }

    const activeCount = participants.filter(
      (p) => p.attendance !== 'inactive' && p.attendance !== 'left'
    ).length;
    if (activeCount < minRequiredPlayers) {
      setAlertModal({
        title: isId ? 'Peserta Aktif Belum Cukup' : 'Not Enough Active Players',
        message: isId
          ? `Untuk ${courtCount} lapangan pada format ${formatDef.name}, dibutuhkan minimal ${minRequiredPlayers} ${unitLabel} berstatus Aktif (saat ini ${activeCount} aktif dari ${participants.length} terdaftar). Kurangi jumlah lapangan atau aktifkan lebih banyak ${unitLabel}.`
          : `For ${courtCount} ${courtCount === 1 ? 'court' : 'courts'} in ${formatDef.name}, at least ${minRequiredPlayers} active ${unitLabel} are required (currently ${activeCount} active out of ${participants.length}). Reduce courts or activate more ${unitLabel}.`,
      });
      return;
    }

    haptic([15, 30, 15]);
    const courts = formatDef.hasCourts
      ? Array.from({ length: courtCount }, (_, idx) => `Court ${idx + 1}`)
      : ['Center Court'];

    const now = new Date().toISOString();
    const isoDate = date ? new Date(date).toISOString() : now;

    // Ensure group assignments exist for group stage
    const normalizedParticipants =
      format === 'group_stage'
        ? participants.map((p, idx) => ({
            ...p,
            groupId: p.groupId || groups[idx % groups.length]?.id || groups[0].id,
          }))
        : participants;

    const activeBadmPreset = BADMINTON_PRESETS.find((p) => p.id === badmintonPreset) || BADMINTON_PRESETS[0];
    const effectiveScoringType: ScoringType = isBadminton
      ? activeBadmPreset.scoringType
      : scoringType;
    const effectivePointsPerMatch: number | 'unlimited' = isBadminton
      ? activeBadmPreset.targetPoints
      : pointsPerMatch;
    const effectiveSetsPerMatch = isBadminton
      ? activeBadmPreset.bestOf
      : setsPerMatch;

    const draftTournament: Tournament = {
      id: generateShortCode(6),
      adminKey: generateShortCode(6),
      name: name.trim(),
      sport: isBadminton ? 'badminton' : 'padel',
      format,
      date: isoDate,
      location: location.trim() || undefined,
      status: 'active',
      scoringType: effectiveScoringType,
      courts,
      clubNames: formatDef.isClub ? clubNames : undefined,
      groups: format === 'group_stage' ? groups : undefined,
      participants: normalizedParticipants,
      rounds: [],
      settings: {
        pointsPerMatch: effectivePointsPerMatch,
        normalScoringRule,
        matchResultPoints,
        setsPerMatch: effectiveSetsPerMatch,
        ...(isBadminton
          ? {
              badmintonScoring: {
                preset: activeBadmPreset.id,
                targetPoints: activeBadmPreset.targetPoints,
                deuce:
                  activeBadmPreset.id === 'bwf_single_21'
                    ? badmintonDeuce21
                    : activeBadmPreset.defaultDeuce,
                maxCap: activeBadmPreset.maxCap,
                bestOf: activeBadmPreset.bestOf,
              },
            }
          : {}),
        mixGroupDisplay,
        mexicanoPairing,
        americanoRoundsMode,
        americanoCourtUsage,
        kothWinningPointsPerCourt: kothCourtPoints,
        kothStartRoundForCourtPoints: kothStartRound,
        kothEliminationCourtCount: kothEliminationCount,
        knockoutMode,
        differentScoringPerRound: diffScoringPerRound,
        qualifiersPerGroup,
        differentQualifiersPerGroup: diffQualifiersPerGroup,
        wildcardsCount,
        includeThirdPlaceMatch: includeThirdPlace,
        customParticipantType,
        sortLeaderboardBy,
        tiebreakingRule,
        initialPlayerOrder,
        hidePublicLeaderboard,
        disableCompensationPoints,
        reduceMatchesForLatePlayers,
      },
      admins: [
        {
          id: uid('adm'),
          name: profile.name,
          role: 'Owner',
          addedAt: now,
        },
      ],
      spinWheels: [],
      logs: [],
      leaderboardRevealed: !hidePublicLeaderboard,
      createdAt: now,
      updatedAt: now,
    };

    const activePlayers = normalizedParticipants.filter((p) => p.attendance !== 'inactive');
    const recRounds = getRecommendedRoundCount(
      format,
      activePlayers.length,
      courts.length,
      americanoCourtUsage
    );
    const rounds = generateRounds(draftTournament, recRounds, []);
    draftTournament.rounds = rounds;
    draftTournament.logs.push({
      id: uid('log'),
      timestamp: now,
      message: `Tournament created (${formatDef.name}). ${normalizedParticipants.length} participant(s), ${courts.length} court(s), and ${rounds.length} round(s) in CourtPlay v2.0.0.`,
    });

    addTournament(draftTournament);
    router.push(`/tournament/${draftTournament.id}`);
  };

  return (
    <AppShell
      title={
        isBadminton
          ? isId
            ? 'Buat Turnamen Badminton'
            : 'Create Badminton Event'
          : isId
          ? 'Buat Turnamen'
          : 'Create Tournament'
      }
      showBack
      hideBottomNav
    >
      <form onSubmit={handleCreate} className="space-y-5 pb-10">
        {isBadminton && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--primary)]/35 bg-[var(--primary-soft)]/50 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--cta-bg)] text-[var(--cta-fg)]">
                <Zap className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--primary)] truncate">
                {isId ? 'Mode Badminton · Rally Point' : 'Badminton Mode · Rally Point'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => router.push('/badminton')}
              className="shrink-0 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-secondary)]"
            >
              {isId ? 'Kembali' : 'Back'}
            </button>
          </div>
        )}
        {/* Basic Info Card */}
        <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4 shadow-xs">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Nama Turnamen' : 'Tournament Name'} *
            </label>
            <div className="relative mt-1.5">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  isId
                    ? 'mis. CourtPlay Minggu Americano'
                    : 'e.g. CourtPlay Sunday Americano'
                }
                className="w-full min-w-0 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-3 pr-10 text-sm font-semibold outline-none focus:border-[var(--primary)]"
              />
              {name && (
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    setName('');
                  }}
                  aria-label={isId ? 'Kosongkan nama turnamen' : 'Clear tournament name'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--primary)] active:scale-95 transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isBadminton
                ? isId
                  ? 'Format Pertandingan Badminton (8 Format)'
                  : 'Badminton Match Format (8 Formats)'
                : isId
                ? 'Format Pertandingan (19 Format)'
                : 'Match Type (All 19 Formats)'}
            </label>
            <MatchTypePicker
              sport={isBadminton ? 'badminton' : 'padel'}
              value={format}
              onChange={(val) => {
                haptic();
                requestFormatChange(val);
              }}
            />
            {!isBadminton && (
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                {isId ? formatDef.shortDescId : formatDef.shortDesc}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Tanggal & Waktu' : 'Tournament Date & Time'}
            </label>
            <input
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 block w-full min-w-0 max-w-full appearance-none rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-3 text-sm font-medium outline-none"
            />
          </div>

          <div className="min-w-0">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isBadminton
                ? isId
                  ? 'Lokasi GOR / Lapangan Badminton'
                  : 'Badminton Hall / Location'
                : isId
                ? 'Lokasi Tempat Padel'
                : 'Padel Venue / Location'}
            </label>
            <div className="relative mt-1.5">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--primary)]" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={
                  isBadminton
                    ? isId
                      ? 'mis. GOR Siliwangi, Bandung'
                      : 'e.g. GOR Siliwangi, Bandung'
                    : isId
                    ? 'mis. Deruzzi Padel Club, Bandung'
                    : 'e.g. Deruzzi Padel Club, Bandung'
                }
                className="w-full min-w-0 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-3.5 py-3 text-sm font-medium outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          {formatDef.hasCourts && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3">
              <div className="min-w-0">
                <span className="text-sm font-bold">
                  {isId ? 'Jumlah Lapangan (Courts)' : 'Number of Courts'}
                </span>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {isId
                    ? `Min. ${minRequiredPlayers} ${isTeamMode ? 'tim' : 'pemain'} aktif untuk ${courtCount} lapangan`
                    : `Min. ${minRequiredPlayers} active ${isTeamMode ? 'teams' : 'players'} needed for ${courtCount} ${courtCount === 1 ? 'court' : 'courts'}`}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    const next = Math.max(1, courtCount - 1);
                    setCourtCount(next);
                    syncKothPoints(next);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-6 text-center font-display text-lg font-extrabold text-[var(--primary)]">
                  {courtCount}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    const next = courtCount + 1;
                    setCourtCount(next);
                    syncKothPoints(next);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-fg)]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Scoring Configuration */}
        <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4 shadow-xs">
          {isBadminton ? (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {isId ? 'Preset Skor Rally Point Badminton' : 'Badminton Rally Point Preset'}
                </label>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {isId
                    ? 'Setiap reli menghasilkan 1 poin (independen, bukan total tetap).'
                    : 'Every rally awards 1 point (independent scores, no fixed sum).'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {BADMINTON_PRESETS.map((preset) => {
                  const active = badmintonPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        haptic();
                        setBadmintonPreset(preset.id);
                        setScoringType(preset.scoringType);
                        setPointsPerMatch(preset.targetPoints);
                        setSetsPerMatch(preset.bestOf);
                      }}
                      className={`w-full rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)]/55 ring-1 ring-[var(--primary)]'
                          : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[var(--primary)]">
                          {isId ? preset.labelId : preset.labelEn}
                        </span>
                        <span
                          className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                            active
                              ? 'border-[var(--primary)] bg-[var(--primary)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                          }`}
                        >
                          {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {isId ? preset.descId : preset.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              {badmintonPreset === 'bwf_single_21' && (
                <label className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs font-semibold cursor-pointer">
                  <span>
                    {isId
                      ? 'Aktifkan Deuce 2 Poin (Cap 30)'
                      : 'Enable 2-pt Deuce (Cap 30)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={badmintonDeuce21}
                    onChange={(e) => setBadmintonDeuce21(e.target.checked)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                </label>
              )}
            </div>
          ) : (
            <>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {isId ? 'Tipe Skor' : 'Scoring Type'}
                </label>
                <SelectField
                  wrapperClassName="mt-1.5"
                  value={scoringType}
                  onChange={(e) => {
                    haptic();
                    setScoringType(e.target.value as ScoringType);
                  }}
                  className="w-full min-w-0 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-3 text-sm font-bold outline-none"
                >
                  <option value="points">
                    {isId ? 'Skor Poin (16, 21, 24, 32 poin)' : 'Point Scoring (16, 21, 24, 32 pts)'}
                  </option>
                  <option value="normal">
                    {isId ? 'Skor Normal (15, 30, 40)' : 'Normal Scoring (15, 30, 40)'}
                  </option>
                  <option value="games_sets">
                    {isId ? 'Game & Set (Lanjutan)' : 'Games & Sets (Advanced)'}
                  </option>
                </SelectField>
              </div>

          {!isBadminton && scoringType === 'points' && (
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Poin per Match' : 'Points per Match'}
              </label>
              <SelectField
                wrapperClassName="mt-1.5"
                value={String(pointsPerMatch)}
                onChange={(e) =>
                  setPointsPerMatch(
                    e.target.value === 'unlimited' ? 'unlimited' : Number(e.target.value)
                  )
                }
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3 text-sm font-semibold outline-none"
              >
                <option value="16">{isId ? '16 Poin' : '16 Points'}</option>
                <option value="21">{isId ? '21 Poin' : '21 Points'}</option>
                <option value="24">{isId ? '24 Poin' : '24 Points'}</option>
                <option value="32">{isId ? '32 Poin' : '32 Points'}</option>
                <option value="unlimited">
                  {isId ? 'Jumlah Tidak Ditentukan' : 'Undefined Amount'}
                </option>
              </SelectField>
            </div>
          )}

          {!isBadminton && scoringType === 'normal' && (
            <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3.5 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Aturan Game (Skor Normal)' : 'Game Rule (Normal Scoring)'}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <SelectField
                  aria-label="Normal Scoring Rule Mode"
                  value={normalScoringRule.mode}
                  onChange={(e) => {
                    haptic();
                    setNormalScoringRule({
                      ...normalScoringRule,
                      mode: e.target.value as 'first_to' | 'total_of',
                    });
                  }}
                  className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-bold outline-none"
                >
                  <option value="first_to">
                    {isId ? 'First to (Kejar Poin)' : 'First to (Target Wins)'}
                  </option>
                  <option value="total_of">
                    {isId ? 'Total of (Jumlah Game)' : 'Total of (Fixed Games)'}
                  </option>
                </SelectField>

                <div className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-1.5">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Target</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={isId ? 'Kurangi Target Skor Normal' : 'Decrease Normal Target'}
                      onClick={() => {
                        haptic();
                        setNormalScoringRule({
                          ...normalScoringRule,
                          target: Math.max(1, normalScoringRule.target - 1),
                        });
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] active:scale-95 transition"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center font-display text-base font-extrabold text-[var(--primary)]">
                      {normalScoringRule.target}
                    </span>
                    <button
                      type="button"
                      aria-label={isId ? 'Tambah Target Skor Normal' : 'Increase Normal Target'}
                      onClick={() => {
                        haptic();
                        setNormalScoringRule({
                          ...normalScoringRule,
                          target: Math.min(12, normalScoringRule.target + 1),
                        });
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)] active:scale-95 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!isBadminton && scoringType === 'games_sets' && (
            <div className="rounded-2xl border border-[var(--gold)]/60 bg-[var(--gold-soft)]/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--primary)]">
                  {isId ? 'Pengaturan Game & Set' : 'Games & Sets Settings'}
                </span>
                <SelectField
                  value={setsPerMatch}
                  onChange={(e) => setSetsPerMatch(Number(e.target.value))}
                  compact
                  className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-bold outline-none"
                >
                  <option value={1}>{isId ? 'Best of 1 Set' : 'Best of 1 Set'}</option>
                  <option value={3}>{isId ? 'Best of 3 Set' : 'Best of 3 Sets'}</option>
                  <option value={5}>{isId ? 'Best of 5 Set' : 'Best of 5 Sets'}</option>
                </SelectField>
              </div>
              <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                {isId ? 'Poin Hasil Pertandingan (Klasemen)' : 'Match Result Points (Standings)'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'win', label: isId ? 'Menang' : 'Win' },
                    { key: 'draw', label: isId ? 'Seri' : 'Draw' },
                    { key: 'loss', label: isId ? 'Kalah' : 'Loss' },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="rounded-xl bg-[var(--bg-surface)] p-2 text-center">
                    <label className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                      {item.label}
                    </label>
                    <input
                      type="number"
                      value={matchResultPoints[item.key]}
                      onChange={(e) =>
                        setMatchResultPoints({
                          ...matchResultPoints,
                          [item.key]: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full bg-transparent text-center font-display text-base font-extrabold outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
          </>
          )}
        </section>

        {/* Format-Specific Settings */}
        {formatDef.isMix && (
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-2">
            <h3 className="font-display text-sm font-bold">
              {isId ? 'Pengaturan Mix' : 'Mix Settings'}
            </h3>
            <div className="flex items-center justify-between text-xs">
              <span>{isId ? 'Tampilan Grup (tampilan saja)' : 'Group Display (display-only)'}</span>
              <SelectField
                value={mixGroupDisplay}
                onChange={(e) => setMixGroupDisplay(e.target.value as 'gender' | 'group')}
                compact
                className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-1.5 font-semibold outline-none"
              >
                <option value="gender">{isId ? 'Gender (♂ / ♀)' : 'Gender (♂ / ♀)'}</option>
                <option value="group">{isId ? 'Grup A / B' : 'Group A / B'}</option>
              </SelectField>
            </div>
          </section>
        )}

        {(format === 'mexicano' ||
          format === 'team_mexicano' ||
          format === 'mixicano' ||
          format === 'single_mexicano' ||
          format === 'club_mexicano') && (
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-2">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display text-sm font-bold">
                {isId ? 'Pengaturan Mexicano' : 'Mexicano Settings'}
              </h3>
              <button
                type="button"
                aria-label={isId ? 'Penjelasan Pairing Mexicano' : 'Explain Mexicano Pairing'}
                onClick={() => {
                  haptic();
                  setShowMexicanoInfo(true);
                }}
                className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-fg)] transition"
              >
                <Info className="h-3 w-3" />
              </button>
            </div>
            <SelectField
              value={mexicanoPairing}
              onChange={(e) => setMexicanoPairing(e.target.value as MexicanoPairingMode)}
              className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs font-semibold outline-none"
            >
              <option value="smart">
                {isId ? 'Smart Pairing (Cerdas)' : 'Smart Pairing'}
              </option>
              <option value="strict">
                {isId ? 'Strict Ranking Pairing (Urutan Ketat)' : 'Strict Ranking Pairing'}
              </option>
            </SelectField>
          </section>
        )}

        {(format === 'koth' || format === 'team_koth') && (
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">
                {isId ? 'Pengaturan KOTH' : 'KOTH Settings'}
              </h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setKothCourtPoints(Array(courtCount).fill(1))}
                  className="rounded-lg border border-[var(--border-warm)] px-2 py-1 text-[10px] font-bold"
                >
                  {isId ? 'Set Semua 1 Poin' : 'Set All to 1 Pt'}
                </button>
                <button
                  type="button"
                  onClick={() => syncKothPoints(courtCount)}
                  className="rounded-lg bg-[var(--primary-soft)] px-2 py-1 text-[10px] font-bold text-[var(--primary)]"
                >
                  {isId ? 'Poin Progresif' : 'Progressive Pts'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: courtCount }, (_, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                >
                  <span className="font-semibold">
                    {isId ? `Bonus Lap. ${idx + 1}` : `Court ${idx + 1} Bonus`}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={kothCourtPoints[idx] ?? 1}
                    onChange={(e) => {
                      const next = [...kothCourtPoints];
                      next[idx] = Number(e.target.value);
                      setKothCourtPoints(next);
                    }}
                    className="w-12 rounded-lg border border-[var(--border-warm)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-center font-bold"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-2.5">
                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Ronde Mulai Poin Lap.' : 'Start Round for Court Pts'}
                </span>
                <input
                  type="number"
                  min={1}
                  value={kothStartRound}
                  onChange={(e) => setKothStartRound(Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full bg-transparent font-bold outline-none"
                />
              </div>
              <div className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-2.5">
                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Lapangan Eliminasi' : 'Elimination Courts'}
                </span>
                <input
                  type="number"
                  min={0}
                  value={kothEliminationCount}
                  onChange={(e) => setKothEliminationCount(Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full bg-transparent font-bold outline-none"
                />
              </div>
            </div>
          </section>
        )}

        {(format === 'knockout' || format === 'group_stage') && (
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">
                {format === 'knockout'
                  ? isId
                    ? 'Pengaturan Gugur (Knockout)'
                    : 'Knockout Settings'
                  : isId
                  ? 'Pengaturan Grup & Gugur'
                  : 'Group & Knockout Settings'}
              </h3>
              <button
                type="button"
                onClick={() => setShowBracketPreview(!showBracketPreview)}
                className="rounded-xl bg-[var(--primary-soft)] px-3 py-1 text-xs font-bold text-[var(--primary)]"
              >
                {showBracketPreview
                  ? isId
                    ? 'Tutup Pratinjau'
                    : 'Hide Preview'
                  : isId
                  ? 'Pratinjau'
                  : 'Preview'}
              </button>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                {isId ? 'Mode Gugur' : 'Knockout Mode'}
              </label>
              <SelectField
                wrapperClassName="mt-1"
                value={knockoutMode}
                onChange={(e) => setKnockoutMode(e.target.value as KnockoutMode)}
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-semibold outline-none"
              >
                <option value="single">
                  {isId
                    ? 'Single Elimination (Kalah langsung gugur)'
                    : 'Single Elimination (Loser is out immediately)'}
                </option>
                <option value="double">
                  {isId
                    ? 'Double Elimination (Kalah sekali turun ke losers bracket)'
                    : 'Double Elimination (First loss drops to losers bracket)'}
                </option>
              </SelectField>
            </div>

            {format === 'group_stage' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Lolos / Grup' : 'Qualifiers / Group'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qualifiersPerGroup}
                    onChange={(e) => setQualifiersPerGroup(Math.max(1, Number(e.target.value)))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Wildcard' : 'Wildcards'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={wildcardsCount}
                    onChange={(e) => setWildcardsCount(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-bold"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={diffScoringPerRound}
                onChange={(e) => setDiffScoringPerRound(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              {isId ? 'Atur sistem skor berbeda tiap ronde' : 'Set different scoring per round'}
            </label>

            {format === 'group_stage' && (
              <>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={diffQualifiersPerGroup}
                    onChange={(e) => setDiffQualifiersPerGroup(e.target.checked)}
                    className="accent-[var(--primary)]"
                  />
                  {isId ? 'Atur jumlah lolos berbeda tiap grup' : 'Set different qualifiers per group'}
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={includeThirdPlace}
                    onChange={(e) => setIncludeThirdPlace(e.target.checked)}
                    className="accent-[var(--primary)]"
                  />
                  {isId ? 'Sertakan perebutan juara 3' : 'Include 3rd place match'}
                </label>
              </>
            )}

            {showBracketPreview && (
              <div className="rounded-2xl bg-[var(--bg-surface-soft)] p-3 text-xs text-[var(--text-secondary)] border border-[var(--border-warm)]">
                {isId ? 'Ringkasan Bagan:' : 'Bracket Summary:'}{' '}
                <strong className="text-[var(--primary)]">
                  {format === 'group_stage'
                    ? `${groups.length * qualifiersPerGroup + wildcardsCount} ${isId ? 'tim lolos' : 'advancing teams'}`
                    : `${participants.length} ${isId ? 'tim' : 'teams'}`}
                </strong>{' '}
                · {knockoutMode === 'single' ? 'Single Elimination' : 'Double Elimination'}
              </div>
            )}
          </section>
        )}

        {(format === 'custom' || format === 'club_custom') && (
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-2">
            <h3 className="font-display text-sm font-bold">
              {isId ? 'Pengaturan Kustom' : 'Custom Settings'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(['players', 'teams'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    haptic();
                    requestCustomTypeChange(pt);
                  }}
                  className={`rounded-xl py-2 text-xs font-bold capitalize border ${
                    customParticipantType === pt
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                  }`}
                >
                  {pt === 'players' ? (isId ? 'Pemain' : 'Players') : isId ? 'Tim' : 'Teams'}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Participants Builder */}
        <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold">
                {isTeamMode
                  ? isId
                    ? 'Tambah Tim'
                    : 'Add Teams'
                  : isId
                  ? 'Tambah Pemain'
                  : 'Add Players'}{' '}
                ({participants.length})
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isId
                  ? `Minimal ${minRequiredPlayers} ${isTeamMode ? 'tim' : 'pemain'} aktif (${courtCount} lapangan)`
                  : `Minimum ${minRequiredPlayers} active ${isTeamMode ? 'teams' : 'players'} (${courtCount} ${courtCount === 1 ? 'court' : 'courts'})`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={fillQuickSample}
                className="flex items-center gap-1 rounded-xl bg-[var(--gold-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--primary)]"
              >
                <Sparkles className="h-3 w-3 text-[var(--gold)]" />
                {isId ? 'Isi Contoh' : 'Quick Fill'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  setShowBulkModal(true);
                }}
                className="flex items-center gap-1 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--primary)] hover:bg-[var(--bg-elevated)]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[var(--primary)]" />
                {isId ? 'Impor Reclub / Daftar' : 'Import Reclub / Paste'}
              </button>
            </div>
          </div>

          {/* Club Names if Club format */}
          {formatDef.isClub && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={clubNames.A}
                onChange={(e) => setClubNames({ ...clubNames, A: e.target.value })}
                placeholder={isId ? 'Nama Klub A' : 'Club A Name'}
                className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-bold"
              />
              <input
                type="text"
                value={clubNames.B}
                onChange={(e) => setClubNames({ ...clubNames, B: e.target.value })}
                placeholder={isId ? 'Nama Klub B' : 'Club B Name'}
                className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-bold"
              />
            </div>
          )}

          {/* Groups if Group Stage */}
          {format === 'group_stage' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">
                  {isId ? 'Grup' : 'Groups'} ({groups.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const letter = String.fromCharCode(65 + groups.length);
                    const nextId = uid('grp');
                    setGroups([
                      ...groups,
                      { id: nextId, name: `${isId ? 'Grup' : 'Group'} ${letter}`, qualifiersCount: qualifiersPerGroup },
                    ]);
                    setSelectedGroupId(nextId);
                  }}
                  className="rounded-xl bg-[var(--primary-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)]"
                >
                  {isId ? '+ Tambah Grup' : '+ Add Group'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGroupId(g.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      selectedGroupId === g.id
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                        : 'border border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                    }`}
                  >
                    {isId ? g.name.replace(/^Group\b/, 'Grup') : g.name} ({participants.filter((p) => p.groupId === g.id).length})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Add Participant Row */}
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder={
                isTeamMode
                  ? isId
                    ? 'Nama tim (mis. Ali & Budi)'
                    : 'Team name (e.g. Ali & Budi)'
                  : isId
                  ? 'Nama pemain...'
                  : 'Player name...'
              }
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddParticipant();
                }
              }}
              className="flex-1 min-w-[160px] rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            {formatDef.isMix && (
              <SelectField
                value={newGender}
                onChange={(e) => setNewGender(e.target.value as 'M' | 'F')}
                compact
                className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-sm font-bold outline-none"
              >
                <option value="M">♂</option>
                <option value="F">♀</option>
              </SelectField>
            )}
            {formatDef.isClub && (
              <SelectField
                value={newClub}
                onChange={(e) => setNewClub(e.target.value as 'A' | 'B')}
                compact
                className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-sm font-bold outline-none"
              >
                <option value="A">{clubNames.A}</option>
                <option value="B">{clubNames.B}</option>
              </SelectField>
            )}
            <button
              type="button"
              onClick={handleAddParticipant}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          {/* Participant Chips / List */}
          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {participants.map((p, idx) => (
              <div
                key={p.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 ${
                  p.attendance === 'inactive'
                    ? 'border-[var(--border-warm)] bg-[var(--bg-elevated)]/60 opacity-75'
                    : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-xs font-bold text-[var(--text-muted)] w-5 shrink-0">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{p.name}</span>
                    {isTeamMode && p.members && p.members.join(' & ') !== p.name && (
                      <span className="block text-[10px] text-[var(--text-muted)] truncate">
                        {p.members[0]} · {p.members[1]}
                      </span>
                    )}
                  </div>
                  {formatDef.isMix && (
                    <span className="text-xs font-bold text-[var(--primary)] shrink-0">
                      {p.gender === 'F' ? '♀' : '♂'}
                    </span>
                  )}
                  {formatDef.isClub && (
                    <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)] shrink-0">
                      {p.club === 'B' ? clubNames.B : clubNames.A}
                    </span>
                  )}
                  {formatDef.supportsGuest && (
                    <button
                      type="button"
                      onClick={() =>
                        setParticipants(
                          participants.map((item) => ({
                            ...item,
                            isGuest: item.id === p.id,
                          }))
                        )
                      }
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                        p.isGuest
                          ? 'bg-[var(--gold)] text-[#0C0C0C]'
                          : 'border border-[var(--border-warm)] text-[var(--text-muted)]'
                      }`}
                    >
                      {p.isGuest
                        ? isId
                          ? 'Tamu ★'
                          : 'Guest ★'
                        : isId
                        ? 'Jadikan Tamu'
                        : 'Set Guest'}
                    </button>
                  )}
                  {format === 'group_stage' && (
                    <SelectField
                      value={p.groupId || groups[0]?.id}
                      onChange={(e) =>
                        setParticipants(
                          participants.map((item) =>
                            item.id === p.id ? { ...item, groupId: e.target.value } : item
                          )
                        )
                      }
                      compact
                      className="rounded-lg border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-bold outline-none"
                    >
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {isId ? g.name.replace(/^Group\b/, 'Grup') : g.name}
                        </option>
                      ))}
                    </SelectField>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      setParticipants(
                        participants.map((item) =>
                          item.id === p.id
                            ? {
                                ...item,
                                attendance:
                                  item.attendance === 'inactive' ? 'active' : 'inactive',
                              }
                            : item
                        )
                      );
                    }}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                      p.attendance === 'inactive'
                        ? 'bg-[var(--text-secondary)] text-white'
                        : 'bg-[var(--success-soft)] text-[var(--success)]'
                    }`}
                  >
                    {p.attendance === 'inactive'
                      ? isId
                        ? 'Belum Datang'
                        : 'Not Arrived'
                      : isId
                      ? 'Aktif'
                      : 'Active'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      setEditingParticipant({ id: p.id, name: p.name });
                    }}
                    aria-label={`${isId ? 'Ubah nama' : 'Edit name'} ${p.name}`}
                    className="text-[var(--text-secondary)] hover:text-[var(--primary)] p-1"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setParticipants(participants.filter((item) => item.id !== p.id))
                    }
                    aria-label={`${isId ? 'Hapus' : 'Delete'} ${p.name}`}
                    className="text-[var(--danger)] p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Americano Settings (Round Robin & Court Usage) */}
        {showAmericanoSettings && (
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-xs">
            <div>
              <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                {isId ? 'Pengaturan Americano' : 'Americano Settings'}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isId
                  ? 'Atur bagaimana pertandingan dimainkan dalam turnamen ini.'
                  : 'Customize how matches are played in this tournament.'}
              </p>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Jumlah Ronde' : 'Number of Rounds'}
              </label>
              <SelectField
                wrapperClassName="mt-1.5"
                value={americanoRoundsMode}
                onChange={(e) => {
                  haptic();
                  const val = e.target.value as AmericanoRoundsMode;
                  if (val === 'full') setAmericanoRoundsMode(val);
                }}
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3 text-sm font-bold outline-none"
              >
                <option value="full">
                  {isId ? 'Full (Round Robin)' : 'Full (Round Robin)'}
                </option>
                <option value="by_rounds" disabled>
                  {isId ? 'By Rounds (PRO · Segera Hadir)' : 'By Rounds (PRO · Coming Soon)'}
                </option>
                <option value="by_duration" disabled>
                  {isId ? 'By Duration (PRO · Segera Hadir)' : 'By Duration (PRO · Coming Soon)'}
                </option>
              </SelectField>
            </div>

            <div className="space-y-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {isId ? 'Penggunaan Lapangan' : 'Court Usage'}
                </label>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {isId
                    ? 'Ronde terakhir mungkin tidak memakai semua lapangan yang tersedia.'
                    : 'The final round may not use all available courts.'}
                </p>
              </div>

              <div className="space-y-2">
                {(
                  [
                    {
                      id: 'fill_all' as const,
                      title: isId ? 'Isi Semua Lapangan (Fill All Courts)' : 'Fill All Courts',
                      desc: isId
                        ? 'Di ronde terakhir semua lapangan tetap terisi, tetapi sebagian pasangan mungkin tidak bertemu atau bertemu lebih dari sekali.'
                        : 'In the final round, all courts are filled, but some may not meet or may meet more than once.',
                    },
                    {
                      id: 'allow_fewer' as const,
                      title: isId
                        ? 'Izinkan Lebih Sedikit Lapangan (Allow Fewer Courts)'
                        : 'Allow Fewer Courts',
                      desc: isId
                        ? 'Di ronde terakhir sebagian lapangan boleh kosong agar semua peserta pasti bertemu minimal sekali.'
                        : 'In the final round, some courts may remain empty to ensure everyone meets at least once.',
                    },
                  ] as const
                ).map((opt) => {
                  const selected = americanoCourtUsage === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        haptic();
                        setAmericanoCourtUsage(opt.id);
                      }}
                      className={`w-full rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 ring-1 ring-[var(--primary)]'
                          : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--primary)]">
                          {opt.title}
                        </span>
                        <span
                          className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                            selected
                              ? 'border-[var(--primary)] bg-[var(--primary)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                          }`}
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Estimated Rounds Info Box */}
            <div className="rounded-2xl border border-[var(--gold)]/60 bg-[var(--gold-soft)]/45 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--text-primary)]">
                  {isId ? 'Estimasi' : 'Estimated'}
                </span>
                <span className="font-display text-sm font-extrabold text-[var(--primary)]">
                  ~ {americanoPlan.totalRounds} {isId ? 'Ronde' : 'Rounds'} ·{' '}
                  {americanoPlan.totalMatches} {isId ? 'Match' : 'Matches'}
                </span>
              </div>
              <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <Info className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                <span>
                  {americanoCourtUsage === 'fill_all' && americanoPlan.hasPartialFinalRound
                    ? isId
                      ? 'Semua lapangan terisi tiap ronde (sebagian pasangan mungkin tidak bertemu).'
                      : 'All courts are filled every round (some pairs may not meet).'
                    : isTeamMode || formatDef.isSingle
                    ? isId
                      ? 'Semua tim/pemain akan bertemu satu sama lain tepat sekali.'
                      : 'All teams/players will face each other once.'
                    : isId
                    ? 'Semua pemain akan berpasangan dengan seluruh pemain lain.'
                    : 'All players will partner with everyone.'}
                </span>
              </p>
              {americanoPlan.usesFewerCourtsOnLastRound && (
                <p className="text-[11px] font-semibold text-[var(--primary)]">
                  {isId
                    ? `Ronde terakhir menggunakan ${americanoPlan.lastRoundMatches} dari ${courtCount} lapangan.`
                    : `Final round uses ${americanoPlan.lastRoundMatches} of ${courtCount} courts.`}
                </p>
              )}
            </div>
          </section>
        )}

        {/* Advanced Settings Accordion */}
        <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <div>
              <span className="font-display text-sm font-extrabold">
                {isId ? 'Pengaturan Lanjutan' : 'Advanced Settings'}
              </span>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isId
                  ? 'Tiebreaker, pengurutan, kompensasi (+M) & Klasemen Privat'
                  : 'Tiebreakers, sorting, compensation (+M) & Private Leaderboard'}
              </p>
            </div>
            {showAdvanced ? (
              <ChevronUp className="h-4.5 w-4.5" />
            ) : (
              <ChevronDown className="h-4.5 w-4.5" />
            )}
          </button>

          {showAdvanced && (
            <div className="border-t border-[var(--border-warm)] p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Urutkan Klasemen Berdasarkan' : 'Sort Leaderboard By'}
                  </label>
                  <SelectField
                    wrapperClassName="mt-1"
                    value={sortLeaderboardBy}
                    onChange={(e) =>
                      setSortLeaderboardBy(e.target.value as SortLeaderboardBy)
                    }
                    className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-semibold outline-none"
                  >
                    <option value="points">{isId ? 'Poin' : 'Points'}</option>
                    <option value="wins">{isId ? 'Kemenangan' : 'Wins'}</option>
                  </SelectField>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Urutan Awal Pemain' : 'Initial Player Order'}
                  </label>
                  <SelectField
                    wrapperClassName="mt-1"
                    value={initialPlayerOrder}
                    onChange={(e) =>
                      setInitialPlayerOrder(e.target.value as InitialPlayerOrder)
                    }
                    className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-semibold outline-none"
                  >
                    <option value="randomize">{isId ? 'Acak' : 'Randomize'}</option>
                    <option value="keep">
                      {isId ? 'Sesuai Urutan Input' : 'Keep as entered'}
                    </option>
                  </SelectField>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Aturan Tiebreak' : 'Tiebreaking Rule'}
                  </label>
                  <button
                    type="button"
                    aria-label={isId ? 'Jelaskan Aturan Tiebreak' : 'Explain Tiebreaking Rule'}
                    onClick={() => {
                      haptic();
                      setShowTiebreakInfo(true);
                    }}
                    className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-fg)] transition"
                  >
                    <Info className="h-3 w-3" />
                  </button>
                </div>
                <SelectField
                  wrapperClassName="mt-1"
                  value={tiebreakingRule}
                  onChange={(e) => setTiebreakingRule(e.target.value as TiebreakingRule)}
                  className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-semibold outline-none"
                >
                  <option value="allow_tied">
                    {isId ? 'Peringkat seri sama (1, 2, 2, 3...)' : 'Allow tied ranks (1, 2, 2, 3...)'}
                  </option>
                  <option value="skip_after_tied">
                    {isId
                      ? 'Lompati setelah seri (1, 2, 2, 4...)'
                      : 'Skip after tied ranks (1, 2, 2, 4...)'}
                  </option>
                  <option value="no_tied">
                    {isId
                      ? 'Tanpa seri (H2H → Abjad: 1, 2, 3, 4)'
                      : 'No tied ranks (H2H → Alphabetical: 1, 2, 3, 4)'}
                  </option>
                </SelectField>
              </div>

              <div className="space-y-2.5 pt-1">
                <label className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--gold)]/50 bg-[var(--gold-soft)]/30 px-3.5 py-2.5 text-xs font-semibold cursor-pointer">
                  <span>{isId ? 'Sembunyikan Klasemen Publik' : 'Hide Public Leaderboard'}</span>
                  <input
                    type="checkbox"
                    checked={hidePublicLeaderboard}
                    onChange={(e) => setHidePublicLeaderboard(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs font-semibold cursor-pointer">
                  <span>
                    {isId ? 'Nonaktifkan Poin Kompensasi (+M)' : 'Disable Compensation Points (+M)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={disableCompensationPoints}
                    onChange={(e) => setDisableCompensationPoints(e.target.checked)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs font-semibold cursor-pointer">
                  <span>
                    {isId
                      ? 'Kurangi Match untuk Pemain Telat & Baru'
                      : 'Reduce Matches for Late & New Players'}
                  </span>
                  <input
                    type="checkbox"
                    checked={reduceMatchesForLatePlayers}
                    onChange={(e) => setReduceMatchesForLatePlayers(e.target.checked)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                </label>
              </div>
            </div>
          )}
        </section>

        {/* Submit CTA */}
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-4 text-base font-extrabold text-[var(--primary-fg)] shadow-lg hover:bg-[var(--primary-hover)] transition"
        >
          {isId ? 'Buat Turnamen' : 'Create Tournament'}
        </button>
      </form>

      {/* Bulk / Reclub Import Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {isId ? 'Impor dari Reclub / Daftar' : 'Import from Reclub / List'}
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1">
              <button
                type="button"
                onClick={() => setImportTab('reclub')}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  importTab === 'reclub'
                    ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {isId ? 'Link Reclub' : 'Reclub Link'}
              </button>
              <button
                type="button"
                onClick={() => setImportTab('text')}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  importTab === 'text'
                    ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {isId ? 'Tempel Daftar Nama' : 'Paste Player List'}
              </button>
            </div>

            {importTab === 'reclub' ? (
              <div className="space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  {isId ? (
                    <>
                      Tempel teks undangan atau link Reclub (otomatis mengambil URL{' '}
                      <code className="font-bold">reclub.co/...</code> dan daftar pemain):
                    </>
                  ) : (
                    <>
                      Paste a Reclub invite message or link (automatically extracts{' '}
                      <code className="font-bold">reclub.co/...</code> and player list):
                    </>
                  )}
                </p>
                <div className="relative">
                  <textarea
                    rows={4}
                    value={reclubInput}
                    onChange={(e) => {
                      setReclubInput(e.target.value);
                      if (pasteFeedback) setPasteFeedback('');
                    }}
                    placeholder={
                      isId
                        ? 'Tempel pesan Reclub beserta RSVP: https://reclub.co/id/m/...'
                        : 'Paste Reclub invite text with RSVP: https://reclub.co/id/m/...'
                    }
                    className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-3 pl-3 pr-12 text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      haptic();
                      setPasteFeedback('');
                      setReclubError('');
                      try {
                        if (!navigator.clipboard?.readText) {
                          setPasteFeedback(
                            isId
                              ? 'Browser tidak mendukung tempel otomatis, silakan tempel manual.'
                              : 'Clipboard paste not supported here, please paste manually.'
                          );
                          return;
                        }
                        const text = await navigator.clipboard.readText();
                        if (!text.trim()) {
                          setPasteFeedback(
                            isId ? 'Clipboard masih kosong.' : 'Clipboard is empty.'
                          );
                          return;
                        }
                        setReclubInput(text.trim());
                      } catch {
                        setPasteFeedback(
                          isId
                            ? 'Izin clipboard ditolak. Silakan tap & tempel manual.'
                            : 'Clipboard access denied. Please tap & paste manually.'
                        );
                      }
                    }}
                    aria-label={isId ? 'Tempel dari clipboard' : 'Paste from clipboard'}
                    title={isId ? 'Tempel dari clipboard' : 'Paste from clipboard'}
                    className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--primary)] shadow-2xs hover:bg-[var(--bg-elevated)] active:scale-95 transition"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                  </button>
                </div>

                {pasteFeedback && (
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {pasteFeedback}
                  </p>
                )}

                {reclubError && (
                  <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-bold text-[var(--danger)]">
                    {reclubError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={reclubLoading || !reclubInput.trim()}
                  onClick={async () => {
                    haptic();
                    setReclubLoading(true);
                    setReclubError('');
                    setReclubResult(null);
                    try {
                      const res = await fetch('/api/reclub', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ input: reclubInput, lang: isId ? 'id' : 'en' }),
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        setReclubError(
                          data.error ||
                            (isId ? 'Gagal mengambil data Reclub.' : 'Failed to fetch Reclub data.')
                        );
                      } else {
                        setReclubResult({
                          title: data.title,
                          confirmed: data.confirmed || [],
                          waitlist: data.waitlist || [],
                        });
                      }
                    } catch {
                      setReclubError(
                        isId ? 'Gagal terhubung ke server.' : 'Failed to connect to server.'
                      );
                    } finally {
                      setReclubLoading(false);
                    }
                  }}
                  className="w-full rounded-2xl bg-[var(--primary)] py-3 text-xs font-bold text-[var(--primary-fg)] disabled:opacity-50"
                >
                  {reclubLoading
                    ? isId
                      ? 'Mengambil Pemain dari Reclub...'
                      : 'Fetching Players from Reclub...'
                    : isId
                    ? 'Ambil Pemain dari Reclub'
                    : 'Fetch Players from Reclub'}
                </button>

                {reclubResult && (
                  <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3.5 space-y-2.5">
                    <p className="text-[11px] font-semibold text-[var(--success)]">
                      {isId
                        ? `Ditemukan ${reclubResult.confirmed.length} pemain confirmed (hanya nama pemain yang diimpor)`
                        : `Found ${reclubResult.confirmed.length} confirmed players (player names only)`}
                      {reclubResult.waitlist.length > 0
                        ? ` · ${reclubResult.waitlist.length} ${isId ? 'daftar tunggu' : 'waitlist'}`
                        : ''}
                    </p>
                    <div className="max-h-32 overflow-y-auto flex flex-wrap gap-1">
                      {reclubResult.confirmed.map((nm, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-warm)] px-2 py-0.5 text-[11px] font-medium"
                        >
                          {nm}
                        </span>
                      ))}
                    </div>
                    {reclubResult.waitlist.length > 0 && (
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeWaitlist}
                          onChange={(e) => setIncludeWaitlist(e.target.checked)}
                          className="accent-[var(--primary)]"
                        />
                        {isId
                          ? `Sertakan ${reclubResult.waitlist.length} pemain daftar tunggu`
                          : `Include ${reclubResult.waitlist.length} waitlist players`}
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        haptic();
                        const toAdd = includeWaitlist
                          ? [...reclubResult.confirmed, ...reclubResult.waitlist]
                          : reclubResult.confirmed;
                        if (isTeamMode) {
                          setPendingAssignPlayers(toAdd);
                          setPendingAssignMode('replace');
                          setShowBulkModal(false);
                          return;
                        }
                        const imported: Participant[] = toAdd.map((nm, i) => ({
                          id: uid('p'),
                          name: nm,
                          gender: i % 2 === 0 ? 'M' : 'F',
                          club: i % 2 === 0 ? 'A' : 'B',
                          groupId:
                            format === 'group_stage'
                              ? groups[i % groups.length]?.id || groups[0]?.id
                              : undefined,
                          attendance: 'active',
                        }));
                        setParticipants(imported);
                        setShowBulkModal(false);
                        setReclubResult(null);
                        setAlertModal(null);
                      }}
                      className="w-full rounded-xl bg-[var(--gold)] py-2.5 text-xs font-extrabold text-[#0C0C0C]"
                    >
                      {isTeamMode
                        ? isId
                          ? `Lanjut Pasangkan Tim (${
                              includeWaitlist
                                ? reclubResult.confirmed.length + reclubResult.waitlist.length
                                : reclubResult.confirmed.length
                            })`
                          : `Assign Teams (${
                              includeWaitlist
                                ? reclubResult.confirmed.length + reclubResult.waitlist.length
                                : reclubResult.confirmed.length
                            })`
                        : `${isId ? 'Impor' : 'Import'} ${
                            includeWaitlist
                              ? reclubResult.confirmed.length + reclubResult.waitlist.length
                              : reclubResult.confirmed.length
                          } ${isId ? 'Pemain' : 'Players'}`}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  {isId
                    ? 'Tempel daftar nama pemain (dipisah baris atau koma):'
                    : 'Paste player names (separated by lines or commas):'}
                </p>
                <textarea
                  rows={6}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'1. Alice\n2. Bob\n3. Charlie\n4. Diana'}
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={handleBulkImport}
                  className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-[var(--primary-fg)]"
                >
                  {isId ? 'Impor Peserta' : 'Import Participants'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Assign Teams Modal for Fix Partner / Team Formats */}
      {pendingAssignPlayers && (
        <AssignTeamsModal
          players={pendingAssignPlayers}
          onBack={() => {
            setPendingAssignPlayers(null);
            setShowBulkModal(true);
          }}
          onConfirm={(assignedTeams) => {
            const importedTeams: Participant[] = assignedTeams.map((team, i) => ({
              id: uid('p'),
              name: team.name,
              members: team.members,
              gender: i % 2 === 0 ? 'M' : 'F',
              club: i % 2 === 0 ? 'A' : 'B',
              groupId:
                format === 'group_stage'
                  ? groups[i % groups.length]?.id || groups[0]?.id
                  : undefined,
              isGuest: formatDef.supportsGuest && i === 0 && pendingAssignMode === 'replace',
              attendance: 'active',
            }));
            if (pendingAssignMode === 'replace') {
              setParticipants(importedTeams);
              setReclubResult(null);
            } else {
              setParticipants((prev) => [...prev, ...importedTeams]);
              setBulkText('');
            }
            setPendingAssignPlayers(null);
            setAlertModal(null);
          }}
        />
      )}

      {/* Rename Participant / Team Modal */}
      {editingParticipant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-xs rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[var(--primary)]">
                {isTeamMode
                  ? isId
                    ? 'Ubah Nama Tim'
                    : 'Rename Team'
                  : isId
                  ? 'Ubah Nama Pemain'
                  : 'Rename Player'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingParticipant(null)}
                aria-label={isId ? 'Tutup' : 'Close'}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="relative">
              <input
                type="text"
                autoFocus
                value={editingParticipant.name}
                onChange={(e) =>
                  setEditingParticipant((prev) =>
                    prev ? { ...prev, name: e.target.value } : null
                  )
                }
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2.5 pl-3.5 pr-9 text-base font-semibold outline-none focus:border-[var(--primary)]"
              />
              {editingParticipant.name && (
                <button
                  type="button"
                  onClick={() =>
                    setEditingParticipant((prev) => (prev ? { ...prev, name: '' } : null))
                  }
                  aria-label={isId ? 'Kosongkan nama' : 'Clear name'}
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditingParticipant(null)}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!editingParticipant.name.trim()}
                onClick={() => {
                  const trimmed = editingParticipant.name.trim();
                  if (!trimmed) return;
                  haptic();
                  setParticipants((prev) =>
                    prev.map((item) =>
                      item.id === editingParticipant.id ? { ...item, name: trimmed } : item
                    )
                  );
                  setEditingParticipant(null);
                }}
                className="rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[var(--primary-fg)] disabled:opacity-50"
              >
                {isId ? 'Simpan' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Format Switch (Individual <-> Team) Confirmation Modal */}
      {pendingModeSwitch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-extrabold text-[var(--primary)]">
                {isId ? 'Ganti Tipe Format?' : 'Switch Format Type?'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {pendingModeSwitch.toTeam
                  ? isId
                    ? `Daftar ${participants.length} pemain saat ini akan dikosongkan menjadi 0 karena format baru menggunakan pasangan tim (Fix Partner). Lanjutkan?`
                    : `Your current ${participants.length} players will be cleared to 0 because the new format uses fixed teams. Continue?`
                  : isId
                  ? `Daftar ${participants.length} tim saat ini akan dikosongkan menjadi 0 karena format baru menggunakan pemain individu. Lanjutkan?`
                  : `Your current ${participants.length} teams will be cleared to 0 because the new format uses individual players. Continue?`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingModeSwitch(null)}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic([12, 24]);
                  if (pendingModeSwitch.nextFormat) {
                    setFormat(pendingModeSwitch.nextFormat);
                  }
                  if (pendingModeSwitch.nextCustomType) {
                    setCustomParticipantType(pendingModeSwitch.nextCustomType);
                  }
                  setParticipants([]);
                  setReclubResult(null);
                  setAlertModal(null);
                  setPendingModeSwitch(null);
                }}
                className="rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[var(--primary-fg)]"
              >
                {isId ? 'Ganti & Kosongkan' : 'Switch & Clear'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Validation Alert Pop-up Modal */}
      {alertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="create-alert-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 animate-mc-pop text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="create-alert-title"
                className="font-display text-lg font-extrabold text-[var(--primary)]"
              >
                {alertModal.title}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {alertModal.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAlertModal(null)}
              className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-[var(--primary-fg)] shadow-md active:scale-95 transition"
            >
              {isId ? 'OK, Mengerti' : 'OK, Got it'}
            </button>
          </div>
        </div>
      )}

      {/* Tiebreaking Rule Info Modal */}
      {showTiebreakInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tiebreak-info-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-3.5 animate-mc-pop"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Info className="h-4 w-4" />
                </div>
                <h3
                  id="tiebreak-info-title"
                  className="font-display text-base font-extrabold text-[var(--primary)]"
                >
                  {isId ? 'Aturan Tiebreak' : 'Tiebreaking Rule'}
                </h3>
              </div>
              <button
                type="button"
                aria-label={isId ? 'Tutup info Aturan Tiebreak' : 'Close Tiebreaking Rule info'}
                onClick={() => setShowTiebreakInfo(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {isId ? (
                <>
                  Aturan penentuan peringkat di klasemen ketika dua atau lebih pemain memiliki
                  total poin, jumlah kemenangan, dan selisih poin (<em>diff</em>) yang sama persis:
                </>
              ) : (
                <>
                  Determines how leaderboard ranks are assigned when two or more players finish
                  with the exact same points, wins, and point differential (<em>diff</em>):
                </>
              )}
            </p>

            <div className="space-y-2 text-xs">
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                <p className="font-bold text-[var(--primary)]">
                  {isId ? '1. Peringkat seri sama (1, 2, 2, 3...)' : '1. Allow tied ranks (1, 2, 2, 3...)'}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {isId
                    ? 'Pemain yang nilainya sama berbagi peringkat yang sama, lalu peringkat berikutnya berlanjut berurutan tanpa lompat (misal juara #2 ada dua orang, berikutnya #3).'
                    : 'Tied players share the same rank, and the next player continues sequentially without skipping a number (e.g. two #2 players, next is #3).'}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                <p className="font-bold text-[var(--primary)]">
                  {isId ? '2. Lompati setelah seri (1, 2, 2, 4...)' : '2. Skip after tied ranks (1, 2, 2, 4...)'}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {isId
                    ? 'Pemain yang seri berbagi peringkat #2, lalu nomor #3 dilewati sehingga pemain keempat langsung menempati peringkat #4 (standar olahraga).'
                    : 'Tied players share rank #2, and rank #3 is skipped so the fourth player takes rank #4 (standard sports ranking).'}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                <p className="font-bold text-[var(--primary)]">
                  {isId ? '3. Tanpa seri (1, 2, 3, 4...)' : '3. No tied ranks (1, 2, 3, 4...)'}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {isId ? (
                    <>
                      Tidak ada peringkat kembar. Jika poin &amp; selisih sama, sistem memecah seri
                      lewat hasil pertemuan langsung (<em>Head-to-Head</em>) lalu urutan abjad nama.
                    </>
                  ) : (
                    <>
                      No shared ranks allowed. Exact ties are broken via{' '}
                      <em>Head-to-Head</em> match results and then alphabetically by name.
                    </>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowTiebreakInfo(false)}
              className="w-full rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[var(--primary-fg)]"
            >
              {isId ? 'Mengerti' : 'Got it'}
            </button>
          </div>
        </div>
      )}

      {/* Mexicano Pairing Info Modal */}
      {showMexicanoInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mexicano-info-title"
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-3.5 animate-mc-pop"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Info className="h-4 w-4" />
                </div>
                <h3
                  id="mexicano-info-title"
                  className="font-display text-base font-extrabold text-[var(--primary)]"
                >
                  {isId ? 'Mode Pairing Mexicano' : 'Mexicano Pairing Mode'}
                </h3>
              </div>
              <button
                type="button"
                aria-label={isId ? 'Tutup info Pairing Mexicano' : 'Close Mexicano Pairing info'}
                onClick={() => setShowMexicanoInfo(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {isId
                ? 'Setelah Round 1 selesai, pemain dikelompokkan per 4 peringkat terdekat di klasemen (Rank 1–4 di Court 1, Rank 5–8 di Court 2, dst.), lalu dipasangkan dengan aturan:'
                : 'After Round 1 finishes, players are grouped by live leaderboard rank in pods of 4 (Rank 1–4 on Court 1, Rank 5–8 on Court 2, etc.) and paired as follows:'}
            </p>

            <div className="space-y-2 text-xs">
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                <p className="font-bold text-[var(--primary)]">
                  {isId ? '1. Smart Pairing (Direkomendasikan)' : '1. Smart Pairing (Recommended)'}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {isId ? (
                    <>
                      Menggunakan pola standar <strong>1-3 vs 2-4</strong> (Rank 1 &amp; 3 melawan
                      Rank 2 &amp; 4), tetapi otomatis berganti ke <strong>1-4 vs 2-3</strong> jika
                      pasangan Rank 1 &amp; 3 terlalu sering berpartner berulang-ulang.
                    </>
                  ) : (
                    <>
                      Uses standard <strong>1-3 vs 2-4</strong> pairing (Rank 1 &amp; 3 against
                      Rank 2 &amp; 4), and automatically switches to <strong>1-4 vs 2-3</strong>{' '}
                      when Rank 1 &amp; 3 have already partnered too frequently.
                    </>
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3">
                <p className="font-bold text-[var(--primary)]">
                  {isId ? '2. Strict Ranking Pairing (Urutan Ketat)' : '2. Strict Ranking Pairing'}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {isId ? (
                    <>
                      Selalu memasangkan secara ketat <strong>1-3 vs 2-4</strong> di setiap round
                      sesuai klasemen terkini, meskipun dua pemain yang sama sudah sering
                      berpartner.
                    </>
                  ) : (
                    <>
                      Always pairs strictly <strong>1-3 vs 2-4</strong> every round based on current
                      standings, even if the same players have already partnered together.
                    </>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMexicanoInfo(false)}
              className="w-full rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[var(--primary-fg)]"
            >
              {isId ? 'Mengerti' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function CreateTournamentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)]">
          <div className="h-10 w-10 rounded-full border-4 border-[var(--border-warm)] border-t-[var(--primary)] animate-spin" />
        </div>
      }
    >
      <CreateTournamentForm />
    </Suspense>
  );
}
