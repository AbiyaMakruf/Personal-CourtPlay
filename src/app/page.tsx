'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Moon,
  Share2,
  Sun,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/context/AppContext';

export default function HomePage() {
  const { isAuthenticated, hydrated, user, tournaments, settings, updateSettings, haptic } =
    useApp();
  const isId = settings.language === 'id';

  const padelStats = useMemo(() => {
    const padelList = tournaments.filter((t) => (t.sport || 'padel') === 'padel');
    const active = padelList.filter((t) => t.status === 'active').length;
    return { total: padelList.length, active };
  }, [tournaments]);

  const badmintonStats = useMemo(() => {
    const list = tournaments.filter((t) => t.sport === 'badminton');
    const active = list.filter((t) => t.status === 'active').length;
    return { total: list.length, active };
  }, [tournaments]);

  if (!hydrated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] cp-court-pattern">
        <div className="h-12 w-12 rounded-full border-4 border-[var(--border-warm)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  // Authenticated: Homepage Pilih Olahraga (Sport Picker)
  if (isAuthenticated) {
    const displayName = user?.name?.split(' ')[0] || (isId ? 'Organizer' : 'Organizer');
    return (
      <AppShell>
        <div className="space-y-6 py-2">
          {/* Greeting Card */}
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-sm space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
              {isId ? 'Selamat Datang' : 'Welcome Back'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
              {isId ? `Halo, ${displayName}!` : `Hey, ${displayName}!`}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {isId
                ? 'Pilih olahraga yang ingin kamu kelola hari ini.'
                : 'Choose the sport you want to manage today.'}
            </p>
          </section>

          {/* Sport Picker Grid */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Pilih Olahraga' : 'Select a Sport'}
              </h2>
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                {isId ? '2 Aktif' : '2 Live'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Padel Card — ACTIVE */}
              <Link
                href="/padel"
                onClick={() => haptic()}
                className="group relative overflow-hidden rounded-3xl border-2 border-[var(--primary)]/50 bg-[var(--bg-surface)] p-5 shadow-md hover:border-[var(--primary)] hover:shadow-xl transition flex flex-col justify-between min-h-[210px]"
              >
                <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[var(--primary)]/15 blur-2xl group-hover:bg-[var(--primary)]/25 transition" />

                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-md">
                    <Trophy className="h-6 w-6" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                    <CheckCircle2 className="h-3 w-3" />
                    {isId ? 'Tersedia' : 'Available'}
                  </span>
                </div>

                <div className="relative mt-5 space-y-1.5">
                  <h3 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                    Padel
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {isId
                      ? '19 format turnamen: Americano, Mexicano, KOTH, Club, Group & Knockout dengan live score.'
                      : '19 formats: Americano, Mexicano, KOTH, Club, Group & Knockout with live scoring.'}
                  </p>
                </div>

                <div className="relative mt-4 flex items-center justify-between border-t border-[var(--border-warm)] pt-3.5">
                  <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--text-secondary)]">
                    <span>
                      {padelStats.total} {isId ? 'Turnamen' : 'Events'}
                    </span>
                    {padelStats.active > 0 && (
                      <span className="inline-flex items-center gap-1 text-[var(--primary)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
                        {padelStats.active} {isId ? 'Aktif' : 'Live'}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--primary)] group-hover:translate-x-0.5 transition">
                    {isId ? 'Masuk' : 'Open'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>

              {/* Badminton Card — ACTIVE */}
              <Link
                href="/badminton"
                onClick={() => haptic()}
                className="group relative overflow-hidden rounded-3xl border-2 border-[var(--primary)]/50 bg-[var(--bg-surface)] p-5 shadow-md hover:border-[var(--primary)] hover:shadow-xl transition flex flex-col justify-between min-h-[210px]"
              >
                <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[var(--primary)]/15 blur-2xl group-hover:bg-[var(--primary)]/25 transition" />

                <div className="relative flex items-start justify-between gap-3 w-full">
                  <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-md">
                    <Zap className="h-6 w-6" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                    <CheckCircle2 className="h-3 w-3" />
                    {isId ? 'Tersedia' : 'Available'}
                  </span>
                </div>

                <div className="relative mt-5 space-y-1.5">
                  <h3 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                    Badminton
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {isId
                      ? 'Skor Rally Point BWF 21 (Best of 3), Mabar 30, Rotasi Ganda, Tunggal & Sistem Gugur.'
                      : 'BWF 21 (Best of 3) rally point, Mabar 30, rotating doubles, singles & knockout.'}
                  </p>
                </div>

                <div className="relative mt-4 flex items-center justify-between border-t border-[var(--border-warm)] pt-3.5 w-full">
                  <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--text-secondary)]">
                    <span>
                      {badmintonStats.total} {isId ? 'Turnamen' : 'Events'}
                    </span>
                    {badmintonStats.active > 0 && (
                      <span className="inline-flex items-center gap-1 text-[var(--primary)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
                        {badmintonStats.active} {isId ? 'Aktif' : 'Live'}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--primary)] group-hover:translate-x-0.5 transition">
                    {isId ? 'Masuk' : 'Open'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            </div>
          </section>

          {/* Quick Links */}
          <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                {isId ? 'Mulai sesi padel baru sekarang?' : 'Ready to launch a new padel session?'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {isId
                  ? 'Langsung atur lapangan, pemain, dan format.'
                  : 'Set up courts, players, and format in seconds.'}
              </p>
            </div>
            <Link
              href="/create-tournament"
              onClick={() => haptic()}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-[var(--cta-bg)] px-4 py-2.5 text-xs font-extrabold text-[var(--cta-fg)] hover:bg-[var(--cta-hover)] transition"
            >
              {isId ? 'Buat' : 'Create'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        </div>
      </AppShell>
    );
  }

  // Unauthenticated: Public CourtPlay Landing Page
  const features = [
    {
      icon: Trophy,
      title: isId ? '19 Format Turnamen' : '19 Match Formats',
      desc: isId
        ? 'Americano, Mexicano, Smart Mexicano, Mixicano, KOTH, Club, hingga Group + Knockout otomatis.'
        : 'Americano, Mexicano, Smart Mexicano, Mixicano, KOTH, Club, and Group + Knockout automated.',
    },
    {
      icon: Zap,
      title: isId ? 'Live Score Publik' : 'Public Live Score',
      desc: isId
        ? 'Bagikan link ke pemain & penonton tanpa perlu login. Update skor dan leaderboard otomatis.'
        : 'Share a link with players and spectators — no login required. Real-time score & leaderboard updates.',
    },
    {
      icon: Users,
      title: isId ? 'Manajemen Kehadiran' : 'Mid-Game Attendance',
      desc: isId
        ? 'Dukung pemain telat, pulang awal, kompensasi +M, dan import nama pemain langsung dari Reclub.'
        : 'Handle late arrivals, early leaves, +M compensation, and quick player import from Reclub.',
    },
    {
      icon: Camera,
      title: isId ? 'Dokumentasi Foto HD' : 'HD Photo Docs',
      desc: isId
        ? 'Upload foto kualitas asli tanpa kompresi langsung dari HP dengan galeri dan lightbox cepat.'
        : 'Upload uncompressed original-quality session photos straight from mobile with instant lightbox.',
    },
    {
      icon: Share2,
      title: isId ? 'Export PNG, PDF & Excel' : 'Share PNG, PDF & Excel',
      desc: isId
        ? 'Template PNG transparan siap tempel di Instagram Story, plus ekspor PDF dan Excel rapi.'
        : 'Transparent PNG leaderboard overlays ready for Instagram Stories, plus clean PDF & Excel exports.',
    },
    {
      icon: BarChart3,
      title: isId ? 'Statistik & Chemistry' : 'Stats & Chemistry',
      desc: isId
        ? 'Pantau retensi pemain, pasangan terbaik, rival terkuat, tren performa 5 sesi, dan alias pemain.'
        : 'Track player retention, best partners, toughest rivals, 5-session form trends, and aliases.',
    },
  ];

  return (
    <div className="min-h-dvh w-full bg-[var(--bg-page)] text-[var(--text-primary)] cp-court-pattern overflow-x-clip">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-warm)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center shrink-0">
            <img
              src="/brand/logo-horizontal.png"
              alt="CourtPlay"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                haptic();
                updateSettings({ language: isId ? 'en' : 'id' });
              }}
              className="rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-secondary)] hover:border-[var(--primary)] transition"
            >
              {isId ? 'ID' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => {
                haptic();
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
              }}
              aria-label={isId ? 'Ubah tema' : 'Toggle theme'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:border-[var(--primary)] transition"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link
              href="/login"
              onClick={() => haptic()}
              className="hidden sm:inline-flex items-center rounded-full border border-[var(--border-strong)] px-4 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--primary)] transition"
            >
              {isId ? 'Masuk' : 'Sign In'}
            </Link>
            <Link
              href="/register"
              onClick={() => haptic()}
              className="inline-flex items-center rounded-full bg-[var(--cta-bg)] px-3.5 sm:px-4 py-1.5 text-xs font-extrabold text-[var(--cta-fg)] hover:bg-[var(--cta-hover)] transition"
            >
              {isId ? 'Daftar' : 'Sign Up'}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pb-16">
        {/* Hero */}
        <section className="relative py-12 sm:py-20 text-center space-y-6">
          <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 h-56 w-56 sm:h-72 sm:w-72 rounded-full bg-[var(--primary)]/15 blur-3xl" />

          <div className="relative inline-flex items-center gap-2 rounded-full border border-[var(--primary)]/35 bg-[var(--primary-soft)] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--primary)] animate-pulse" />
            {isId ? 'Platform Turnamen Olahraga Raket' : 'Racket Sports Tournament Platform'}
          </div>

          <h1 className="relative mx-auto max-w-3xl font-display text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-[var(--text-primary)]">
            {isId ? (
              <>
                Kelola Turnamen{' '}
                <span className="text-[var(--primary)]">Lebih Cepat</span> & Terlihat Pro.
              </>
            ) : (
              <>
                Run Tournaments{' '}
                <span className="text-[var(--primary)]">Faster</span> & Look Pro.
              </>
            )}
          </h1>

          <p className="relative mx-auto max-w-xl text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
            {isId
              ? 'CourtPlay membantu komunitasmu membuat jadwal otomatis, mencatat skor langsung dari HP, membagikan halaman live publik, hingga mengekspor hasil siap posting.'
              : 'CourtPlay helps your community automate brackets, score matches live from mobile, share public live links, and export Instagram-ready leaderboards.'}
          </p>

          <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2 max-w-md sm:max-w-none mx-auto">
            <Link
              href="/register"
              onClick={() => haptic()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--cta-bg)] px-6 py-3.5 text-sm font-extrabold text-[var(--cta-fg)] shadow-lg hover:bg-[var(--cta-hover)] transition"
            >
              {isId ? 'Mulai Gratis Sekarang' : 'Get Started Free'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              onClick={() => haptic()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-3.5 text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)] transition"
            >
              {isId ? 'Sudah Punya Akun? Masuk' : 'Already Have an Account? Sign In'}
            </Link>
          </div>
        </section>

        {/* Sports Preview */}
        <section className="py-6 sm:py-8 space-y-4">
          <div className="text-center space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
              {isId ? 'Multi-Olahraga' : 'Multi-Sport'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
              {isId ? 'Satu Platform, Beragam Lapangan' : 'One Platform, Multiple Courts'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-3xl border-2 border-[var(--primary)]/50 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-3 shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-fg)]">
                  <Trophy className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[var(--primary-soft)] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                  {isId ? 'Aktif Sekarang' : 'Live Now'}
                </span>
              </div>
              <h3 className="font-display text-xl font-extrabold">Padel</h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {isId
                  ? '19 format lengkap, aturan tiebreak & +M, live link publik, dokumentasi foto, serta statistik komunitas.'
                  : '19 complete formats, tiebreak & +M rules, public live links, photo docs, and community analytics.'}
              </p>
            </div>

            <div className="rounded-3xl border-2 border-[var(--primary)]/50 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-3 shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-fg)]">
                  <Zap className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[var(--primary-soft)] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--primary)]">
                  {isId ? 'Aktif Sekarang' : 'Live Now'}
                </span>
              </div>
              <h3 className="font-display text-xl font-extrabold">Badminton</h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {isId
                  ? 'BWF 21 (Best of 3), Mabar 30, Rotasi Ganda, Tunggal & Sistem Gugur dengan skor rally point.'
                  : 'BWF 21 (Best of 3), Mabar 30, Rotating Doubles, Singles & Knockout with rally point scoring.'}
              </p>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="py-10 sm:py-14 space-y-6">
          <div className="text-center space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
              {isId ? 'Fitur Unggulan' : 'Built for Organizers'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
              {isId ? 'Semua yang Dibutuhkan di Pinggir Lapangan' : 'Everything You Need Courtside'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-2.5 hover:border-[var(--primary)]/50 transition"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {feat.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="rounded-3xl border border-[var(--primary)]/40 bg-[var(--bg-surface)] p-6 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
            {isId ? 'Siap Menjalankan Sesi Berikutnya?' : 'Ready to Run Your Next Session?'}
          </h2>
          <p className="mx-auto max-w-md text-xs sm:text-sm text-[var(--text-secondary)]">
            {isId
              ? 'Buat akun organizer dalam hitungan detik. Setiap komunitas punya ruang data dan statistik pribadi yang aman.'
              : 'Create your organizer account in seconds. Every community gets its own private workspace and analytics.'}
          </p>
          <div className="pt-1">
            <Link
              href="/register"
              onClick={() => haptic()}
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--cta-bg)] px-6 py-3.5 text-sm font-extrabold text-[var(--cta-fg)] shadow-lg hover:bg-[var(--cta-hover)] transition"
            >
              {isId ? 'Daftar Akun Gratis' : 'Create Free Account'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-warm)] bg-[var(--bg-surface)]/70">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 py-5 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <img src="/brand/logo-mark.png" alt="CourtPlay" className="h-5 w-5 object-contain" />
            <span className="font-semibold text-[var(--text-secondary)]">CourtPlay</span>
          </div>
          <p>
            © {new Date().getFullYear()} CourtPlay.{' '}
            {isId ? 'Seluruh hak cipta dilindungi.' : 'All rights reserved.'}
          </p>
        </div>
      </footer>
    </div>
  );
}
