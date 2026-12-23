'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  Copy,
  Layers,
  MapPin,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Users,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import LiveIntroOverlay, { LiveIntroVariant } from '@/components/LiveIntroOverlay';
import { useApp } from '@/context/AppContext';

const STYLE_OPTIONS: {
  id: LiveIntroVariant;
  labelId: string;
  labelEn: string;
  shortLabel: string;
}[] = [
  {
    id: 'court-reveal',
    labelId: '1. Court Reveal',
    labelEn: '1. Court Reveal',
    shortLabel: 'Court Reveal',
  },
  {
    id: 'luxury-splash',
    labelId: '2. Luxury Splash',
    labelEn: '2. Luxury Splash',
    shortLabel: 'Luxury Splash',
  },
  {
    id: 'rally-loader',
    labelId: '3. Ball Rally',
    labelEn: '3. Ball Rally',
    shortLabel: 'Ball Rally',
  },
];

const VALID_STYLES: LiveIntroVariant[] = ['court-reveal', 'luxury-splash', 'rally-loader'];

const DUMMY_TOURNAMENT = {
  name: 'CourtPlay Saturday Night',
  formatName: 'Americano',
  location: 'Padel Pro Kemang',
  playersCount: 8,
  courtsCount: 2,
  pointsTarget: 21,
  status: 'active' as const,
};

const DUMMY_MATCHES = [
  {
    court: 1,
    teamA: ['Raka', 'Dina'],
    teamB: ['Budi', 'Sari'],
    scoreA: 12,
    scoreB: 9,
    finished: true,
  },
  {
    court: 2,
    teamA: ['Andi', 'Citra'],
    teamB: ['Fajar', 'Maya'],
    scoreA: 10,
    scoreB: 11,
    finished: false,
  },
];

const DUMMY_LEADERBOARD = [
  { rank: 1, name: 'Raka', matches: 3, wins: 3, diff: '+14', points: 44 },
  { rank: 2, name: 'Dina', matches: 3, wins: 2, diff: '+9', points: 40 },
  { rank: 3, name: 'Maya', matches: 3, wins: 2, diff: '+6', points: 38 },
  { rank: 4, name: 'Fajar', matches: 3, wins: 2, diff: '+3', points: 35 },
  { rank: 5, name: 'Budi', matches: 3, wins: 1, diff: '-4', points: 31 },
  { rank: 6, name: 'Citra', matches: 3, wins: 1, diff: '-7', points: 29 },
  { rank: 7, name: 'Andi', matches: 3, wins: 1, diff: '-9', points: 27 },
  { rank: 8, name: 'Sari', matches: 3, wins: 0, diff: '-12', points: 24 },
];

function LiveDemoContent() {
  const searchParams = useSearchParams();
  const { settings, updateSettings, haptic } = useApp();
  const isId = settings.language === 'id';

  const paramStyle = searchParams.get('style') as LiveIntroVariant | null;
  const initialStyle: LiveIntroVariant =
    paramStyle && VALID_STYLES.includes(paramStyle) ? paramStyle : 'court-reveal';

  const [variant, setVariant] = useState<LiveIntroVariant>(initialStyle);
  const [showIntro, setShowIntro] = useState(true);
  const [playKey, setPlayKey] = useState(1);
  const [tab, setTab] = useState<'rounds' | 'leaderboard'>('rounds');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (paramStyle && VALID_STYLES.includes(paramStyle) && paramStyle !== variant) {
      setVariant(paramStyle);
      setPlayKey((k) => k + 1);
      setShowIntro(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramStyle]);

  const triggerIntro = (nextVariant: LiveIntroVariant) => {
    haptic();
    setVariant(nextVariant);
    setPlayKey((k) => k + 1);
    setShowIntro(true);
  };

  const handleReplay = () => {
    haptic();
    setPlayKey((k) => k + 1);
    setShowIntro(true);
  };

  const handleCopyLink = async () => {
    haptic();
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://courtplay.app';
    const shareUrl = `${origin}/live/demo?style=${variant}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback: ignore if clipboard API unavailable
    }
  };

  return (
    <>
      {showIntro && (
        <LiveIntroOverlay
          key={playKey}
          variant={variant}
          tournamentName={DUMMY_TOURNAMENT.name}
          formatName={DUMMY_TOURNAMENT.formatName}
          location={DUMMY_TOURNAMENT.location}
          status={DUMMY_TOURNAMENT.status}
          isId={isId}
          durationMs={2400}
          onComplete={() => setShowIntro(false)}
        />
      )}

      <AppShell
        title={DUMMY_TOURNAMENT.name}
        publicMode
        hideBottomNav
        rightActions={
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-[10px] font-extrabold uppercase text-[var(--success)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)] animate-pulse" />
            {isId ? 'Langsung' : 'Live'}
          </span>
        }
      >
        <div className="space-y-4 pb-36">
          {/* Preview Banner */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--gold)]/45 bg-[var(--gold-soft)]/70 px-3.5 py-2.5 text-xs text-[var(--primary)]">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--gold)]" />
              <span className="font-semibold truncate">
                {isId
                  ? 'Halaman Dummy Preview Intro — Data Contoh'
                  : 'Dummy Intro Preview Page — Sample Data'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--primary)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)]"
            >
              <RotateCcw className="h-3 w-3" />
              Replay
            </button>
          </div>

          {/* Header Summary Card (matching /live/[id]) */}
          <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-3 py-1 text-xs font-bold text-[var(--primary-fg)]">
                <Trophy className="h-3.5 w-3.5 text-[var(--gold)]" />
                {DUMMY_TOURNAMENT.formatName}
              </span>
              <span className="rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[var(--success)]">
                {isId ? 'Aktif' : 'Active'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--gold)]" />
                {DUMMY_TOURNAMENT.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-[var(--gold)]" />
                {DUMMY_TOURNAMENT.playersCount} {isId ? 'Pemain' : 'Players'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3.5 w-3.5 text-[var(--gold)]" />
                {DUMMY_TOURNAMENT.courtsCount} {isId ? 'Lapangan' : 'Courts'} &bull;{' '}
                {DUMMY_TOURNAMENT.pointsTarget} {isId ? 'Poin' : 'Pts'}
              </span>
            </div>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setTab('rounds')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === 'rounds'
                  ? 'bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {isId ? 'Ronde 3 (Aktif)' : 'Round 3 (Active)'}
            </button>
            <button
              type="button"
              onClick={() => setTab('leaderboard')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === 'leaderboard'
                  ? 'bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {isId ? 'Klasemen' : 'Leaderboard'}
            </button>
          </div>

          {/* Tab Content */}
          {tab === 'rounds' ? (
            <div className="space-y-3">
              {DUMMY_MATCHES.map((m) => (
                <div
                  key={m.court}
                  className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                      {isId ? `Lapangan ${m.court}` : `Court ${m.court}`}
                    </span>
                    {m.finished ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--success)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isId ? 'Selesai' : 'Finished'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--warning)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--warning)] animate-pulse" />
                        {isId ? 'Berlangsung' : 'In Progress'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div className="text-left">
                      <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                        {m.teamA[0]}
                      </p>
                      <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                        {m.teamA[1]}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2 font-display text-xl font-extrabold text-[var(--primary)]">
                      <span>{m.scoreA}</span>
                      <span className="text-xs font-semibold text-[var(--text-muted)]">-</span>
                      <span>{m.scoreB}</span>
                    </div>

                    <div className="text-right">
                      <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                        {m.teamB[0]}
                      </p>
                      <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                        {m.teamB[1]}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-xs">
              <div className="grid grid-cols-[36px_1fr_44px_48px_52px] items-center gap-2 border-b border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <span>#</span>
                <span>{isId ? 'Pemain' : 'Player'}</span>
                <span className="text-center">W</span>
                <span className="text-center">+/-</span>
                <span className="text-right">{isId ? 'Poin' : 'Pts'}</span>
              </div>
              {DUMMY_LEADERBOARD.map((row) => (
                <div
                  key={row.rank}
                  className="grid grid-cols-[36px_1fr_44px_48px_52px] items-center gap-2 border-b border-[var(--border-warm)]/60 px-3.5 py-2.5 text-sm last:border-b-0"
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                      row.rank <= 3
                        ? 'bg-[var(--gold-soft)] text-[var(--primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {row.rank}
                  </span>
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {row.name}
                  </span>
                  <span className="text-center text-xs font-semibold text-[var(--text-secondary)]">
                    {row.wins}
                  </span>
                  <span className="text-center text-xs font-semibold text-[var(--text-secondary)]">
                    {row.diff}
                  </span>
                  <span className="text-right font-display font-extrabold text-[var(--primary)]">
                    {row.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </AppShell>

      {/* Sticky Bottom Preview Control Dock */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-warm)] bg-[var(--bg-surface)]/95 px-3 py-3 backdrop-blur-md shadow-[0_-8px_24px_rgba(42,18,21,0.08)]">
        <div className="mx-auto w-full max-w-2xl space-y-2.5">
          {/* Style Selector Pills */}
          <div className="grid grid-cols-3 gap-1.5">
            {STYLE_OPTIONS.map((opt) => {
              const active = variant === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => triggerIntro(opt.id)}
                  className={`truncate rounded-xl border px-2 py-2 text-[11px] sm:text-xs font-bold transition ${
                    active
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs'
                      : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {isId ? opt.labelId : opt.labelEn}
                </button>
              );
            })}
          </div>

          {/* Utility Row: Replay / Theme / Copy Link */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[var(--primary)]" />
              Replay
            </button>

            <button
              type="button"
              onClick={() => {
                haptic();
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              {settings.theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[var(--gold)]" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Dark
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--gold)]/50 bg-[var(--gold-soft)] px-2.5 py-2 text-xs font-bold text-[var(--primary)] transition hover:brightness-95"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                  {isId ? 'Disalin!' : 'Copied!'}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {isId ? 'Salin Link' : 'Copy Link'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default function LiveDemoPage() {
  return (
    <Suspense fallback={null}>
      <LiveDemoContent />
    </Suspense>
  );
}
