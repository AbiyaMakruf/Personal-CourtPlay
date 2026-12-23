'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Trophy } from 'lucide-react';

export type LiveIntroVariant = 'court-reveal' | 'luxury-splash' | 'rally-loader';

export interface LiveIntroOverlayProps {
  variant: LiveIntroVariant;
  tournamentName: string;
  formatName: string;
  sport?: 'padel' | 'badminton';
  location?: string;
  status?: 'active' | 'finished';
  isId?: boolean;
  durationMs?: number;
  onComplete: () => void;
  onSkip?: () => void;
}

export default function LiveIntroOverlay({
  variant,
  tournamentName,
  formatName,
  sport,
  location,
  status = 'active',
  isId = true,
  durationMs = 2400,
  onComplete,
  onSkip,
}: LiveIntroOverlayProps) {
  const [phase, setPhase] = useState<'playing' | 'exiting'>('playing');
  const exitTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const finishNow = (callback?: () => void, exitDuration = 480) => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
    setPhase('exiting');
    doneTimerRef.current = window.setTimeout(() => {
      callback?.();
      onComplete();
    }, exitDuration);
  };

  useEffect(() => {
    completedRef.current = false;
    setPhase('playing');

    exitTimerRef.current = window.setTimeout(() => {
      finishNow(undefined, 500);
    }, durationMs);

    return () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, durationMs]);

  const hasLocation = Boolean(location && location.trim().length > 0);
  const sportLabel = sport ? (sport === 'badminton' ? 'BADMINTON' : 'PADEL') : null;
  const isExiting = phase === 'exiting';
  const liveLabel =
    status === 'active'
      ? isId
        ? 'LANGSUNG'
        : 'LIVE'
      : isId
        ? 'SELESAI'
        : 'FINISHED';

  const progressStyle = {
    '--mc-intro-duration': `${durationMs}ms`,
  } as React.CSSProperties;

  const skipButton = (darkSurface: boolean) => (
    <button
      type="button"
      onClick={() => finishNow(onSkip, 280)}
      className={`fixed right-4 top-4 z-[120] rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
        darkSurface
          ? 'border-[#A3CE14]/40 bg-black/35 text-[#F5F7F2] hover:bg-black/55'
          : 'border-[var(--border-strong)] bg-[var(--bg-surface)]/80 text-[var(--primary)] hover:bg-[var(--bg-elevated)]'
      }`}
    >
      {isId ? 'Lewati' : 'Skip'}
    </button>
  );

  // 1. Cinematic Court Reveal (sliding blackout court doors)
  if (variant === 'court-reveal') {
    return (
      <div
        className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden ${
          isExiting ? 'pointer-events-none' : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={isId ? 'Animasi pembuka turnamen' : 'Tournament intro animation'}
      >
        {skipButton(true)}

        {/* Left Court Door */}
        <div
          className={`absolute inset-y-0 left-0 w-1/2 border-r border-[#A3CE14]/45 bg-[#141414] transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] mc-net-pattern ${
            isExiting ? '-translate-x-full' : 'translate-x-0'
          }`}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-[#242E0B]/85 via-[#141414]/95 to-[#0C0C0C]" />
          {/* Subtle vertical court line */}
          <div className="absolute inset-y-12 left-8 w-px bg-[#A3CE14]/25 sm:left-16" />
        </div>

        {/* Right Court Door */}
        <div
          className={`absolute inset-y-0 right-0 w-1/2 border-l border-[#A3CE14]/45 bg-[#141414] transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] mc-net-pattern ${
            isExiting ? 'translate-x-full' : 'translate-x-0'
          }`}
        >
          <div className="absolute inset-0 bg-gradient-to-bl from-[#242E0B]/85 via-[#141414]/95 to-[#0C0C0C]" />
          {/* Subtle vertical court line */}
          <div className="absolute inset-y-12 right-8 w-px bg-[#A3CE14]/25 sm:right-16" />
        </div>

        {/* Center Crest & Info */}
        <div
          className={`relative z-10 flex w-full max-w-sm flex-col items-center px-6 text-center transition-all duration-300 ${
            isExiting ? 'scale-105 opacity-0' : 'scale-100 opacity-100'
          }`}
        >
          {/* Logo Crest with Pulse Ring */}
          <div className="relative mb-5 flex h-24 w-24 items-center justify-center">
            <span className="mc-intro-pulse-ring absolute inset-0 rounded-full border-2 border-[#A3CE14]/70" />
            <span
              className="mc-intro-pulse-ring absolute inset-0 rounded-full border border-[#D7F462]/40"
              style={{ animationDelay: '0.7s' }}
            />
            <img
              src="/brand/logo-mark.png"
              alt="CourtPlay"
              className="relative h-20 w-20 rounded-full object-contain bg-[#141414] p-2 ring-2 ring-[#A3CE14] shadow-[0_0_32px_rgba(163,206,20,0.35)]"
            />
          </div>

          {/* Live Pill */}
          <div
            className="mc-intro-fade-up inline-flex items-center gap-1.5 rounded-full border border-[#A3CE14]/45 bg-[#A3CE14]/15 px-3 py-1 text-[10px] font-extrabold tracking-[0.2em] text-[#F4FDCA]"
            style={{ animationDelay: '0.08s' }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#A3CE14] animate-pulse" />
            {sportLabel ? `${sportLabel} · ` : ''}
            {liveLabel}
          </div>

          {/* Tournament Name */}
          <h1
            className="mc-intro-fade-up mt-3.5 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F7F2] drop-shadow-sm"
            style={{ animationDelay: '0.18s' }}
          >
            {tournamentName}
          </h1>

          {/* Stylized Court Divider with Streaking Ball */}
          <div
            className="mc-intro-fade-up relative my-4 h-[2px] w-44 overflow-hidden rounded-full bg-[#A3CE14]/25"
            style={{ animationDelay: '0.26s' }}
          >
            <span className="mc-intro-streak absolute inset-y-0 left-0 w-16 rounded-full bg-gradient-to-r from-transparent via-[#D7F462] to-transparent" />
          </div>

          {/* Format & Location */}
          <div
            className="mc-intro-fade-up flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[#D6DDD0]"
            style={{ animationDelay: '0.32s' }}
          >
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 backdrop-blur-sm">
              <Trophy className="h-3.5 w-3.5 text-[#D7F462]" />
              {formatName}
            </span>
            {hasLocation && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 backdrop-blur-sm">
                <MapPin className="h-3.5 w-3.5 text-[#D7F462]" />
                {location}
              </span>
            )}
          </div>

          {/* Progress Bar */}
          <div
            className="mt-7 h-1 w-48 overflow-hidden rounded-full bg-white/15"
            style={progressStyle}
          >
            <div className="mc-intro-progress h-full w-full rounded-full bg-gradient-to-r from-[#5F7D0E] via-[#D7F462] to-[#A3CE14]" />
          </div>
          <p className="mt-2.5 text-[11px] font-medium tracking-wide text-[#B8BDB2]">
            {isId ? 'Membuka lapangan...' : 'Opening the court...'}
          </p>
        </div>
      </div>
    );
  }

  // 2. Electric Blackout & Lime Splash
  if (variant === 'luxury-splash') {
    return (
      <div
        className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isExiting ? 'pointer-events-none scale-110 opacity-0' : 'scale-100 opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 38%, #242E0B 0%, #141414 52%, #0C0C0C 100%)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label={isId ? 'Animasi pembuka turnamen' : 'Tournament intro animation'}
      >
        {skipButton(true)}

        {/* Ambient Lime Glow */}
        <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#A3CE14]/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 mc-net-pattern opacity-40" />

        <div className="relative z-10 flex w-full max-w-sm flex-col items-center px-6 text-center">
          {/* Double Orbital Lime Rings */}
          <div className="relative mb-5 flex h-32 w-32 items-center justify-center">
            <div className="mc-intro-spin absolute inset-0 rounded-full border border-dashed border-[#A3CE14]/55" />
            <div className="mc-intro-spin-reverse absolute inset-2.5 rounded-full border-2 border-transparent border-t-[#D7F462] border-r-[#A3CE14]/60" />
            <div className="relative h-20 w-20 overflow-hidden rounded-full bg-[#141414] p-2 ring-2 ring-[#A3CE14] shadow-[0_0_40px_rgba(163,206,20,0.45)]">
              <img src="/brand/logo-mark.png" alt="CourtPlay" className="h-full w-full object-contain" />
              {/* Diagonal Shimmer */}
              <div className="mc-intro-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
            </div>
          </div>

          {/* Brand Wordmark */}
          <div className="mc-intro-fade-up" style={{ animationDelay: '0.08s' }}>
            <span className="block font-display text-xl font-extrabold tracking-[0.14em] uppercase text-[#D7F462]">
              CourtPlay
            </span>
            <span className="block text-xs font-semibold tracking-wider text-[#F4FDCA]/85">
              {isId ? 'Manajemen Turnamen' : 'Tournament Manager'}
            </span>
          </div>

          {/* Elevated Glassmorphic Tournament Card */}
          <div
            className="mc-intro-fade-up relative mt-5 w-full overflow-hidden rounded-3xl border border-[#A3CE14]/30 bg-white/[0.06] p-4 backdrop-blur-md shadow-xl"
            style={{ animationDelay: '0.22s' }}
          >
            <div className="mc-intro-shimmer pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-[#D7F462]/15 to-transparent" />

            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#A3CE14]/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.18em] text-[#F4FDCA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#A3CE14] animate-pulse" />
              {sportLabel ? `${sportLabel} · ` : ''}
              {liveLabel}
            </div>

            <h1 className="mt-2 font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#F5F7F2]">
              {tournamentName}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-[#B8BDB2]">
              <span className="inline-flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-[#D7F462]" />
                {formatName}
              </span>
              {hasLocation && (
                <>
                  <span className="text-[#A3CE14]/50">&bull;</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#D7F462]" />
                    {location}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Sleek Lime Progress Line */}
          <div
            className="mt-6 h-[3px] w-44 overflow-hidden rounded-full bg-white/15"
            style={progressStyle}
          >
            <div className="mc-intro-progress h-full w-full rounded-full bg-gradient-to-r from-[#5F7D0E] via-[#F4FDCA] to-[#A3CE14]" />
          </div>
        </div>
      </div>
    );
  }

  // 3. Padel Ball Rally Loader (warm light/dark adaptive)
  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)] mc-net-pattern transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isExiting ? 'pointer-events-none -translate-y-6 opacity-0' : 'translate-y-0 opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Animasi pembuka turnamen' : 'Tournament intro animation'}
    >
      {skipButton(false)}

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center px-6 text-center">
        {/* Compact Brand Row */}
        <div className="mc-intro-fade-up mb-5 flex items-center gap-2.5">
          <img
            src="/brand/logo-mark.png"
            alt="CourtPlay"
            className="h-10 w-10 rounded-full object-contain bg-[var(--bg-elevated)] p-1.5 ring-2 ring-[var(--gold)] shadow-sm"
          />
          <div className="text-left leading-tight">
            <span className="block font-display text-base font-extrabold text-[var(--primary)]">
              CourtPlay
            </span>
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              {isId ? 'Skor Langsung' : 'Live Scoreboard'}
            </span>
          </div>
        </div>

        {/* Animated Mini Court Card */}
        <div className="w-full rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-lg">
          <div className="relative mx-auto flex h-32 w-full max-w-[260px] items-center justify-center overflow-hidden rounded-2xl bg-[var(--primary-soft)]/55">
            {/* Court Floor Perspective Line */}
            <div className="absolute inset-x-4 bottom-5 h-[2px] rounded-full bg-[var(--primary)]/35" />
            <div className="absolute bottom-5 left-4 h-12 w-[2px] rounded-full bg-[var(--primary)]/30" />
            <div className="absolute bottom-5 right-4 h-12 w-[2px] rounded-full bg-[var(--primary)]/30" />

            {/* Center Net */}
            <div className="absolute bottom-5 left-1/2 flex h-12 -translate-x-1/2 flex-col items-center">
              <div className="h-1.5 w-2 rounded-full bg-[var(--gold)] shadow-sm" />
              <div className="h-full w-[2px] border-l-2 border-dashed border-[var(--primary)]/60" />
            </div>

            {/* Ball Shadow */}
            <div className="mc-intro-ball-shadow absolute bottom-4 h-2 w-7 rounded-full bg-[var(--primary)]/35 blur-[2px]" />

            {/* Rallying Ball */}
            <div className="mc-intro-ball-arc absolute bottom-6 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--primary)] bg-[var(--gold)] shadow-[0_6px_14px_rgba(163,206,20,0.45)]">
              <span className="h-4 w-4 rounded-full border-l-2 border-r-2 border-white/80" />
            </div>
          </div>

          {/* Live Status & Tournament Info */}
          <div className="mt-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--success)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)] animate-pulse" />
              {sportLabel ? `${sportLabel} · ` : ''}
              {liveLabel}
            </span>

            <h1 className="mt-2 font-display text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
              {tournamentName}
            </h1>

            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-[var(--gold)]" />
                {formatName}
              </span>
              {hasLocation && (
                <>
                  <span>&bull;</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[var(--gold)]" />
                    {location}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div
            className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
            style={progressStyle}
          >
            <div className="mc-intro-progress h-full w-full rounded-full bg-gradient-to-r from-[var(--primary)] via-[var(--gold)] to-[var(--primary)]" />
          </div>

          <p className="mt-2.5 text-[11px] font-medium text-[var(--text-muted)]">
            {isId ? 'Menyiapkan skor langsung...' : 'Preparing live scoreboard...'}
          </p>
        </div>
      </div>
    </div>
  );
}
