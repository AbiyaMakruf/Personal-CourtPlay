'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Camera,
  Check,
  ChevronRight,
  LogOut,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProfileRecapShareModal from '@/components/ProfileRecapShareModal';
import { useApp } from '@/context/AppContext';

export default function ProfilePage() {
  const { user, profile, updateProfile, tournaments, logout, settings, hydrated, haptic } = useApp();
  const isId = settings.language === 'id';

  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [clubName, setClubName] = useState(profile.clubName);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showRecapModal, setShowRecapModal] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    setName(profile.name);
    setUsername(profile.username);
    setClubName(profile.clubName);
  }, [hydrated, profile]);

  const padelCount = tournaments.filter((t) => (t.sport || 'padel') === 'padel').length;
  const badmintonCount = tournaments.filter((t) => t.sport === 'badminton').length;
  const totalMatches = tournaments.reduce(
    (sum, t) =>
      sum + t.rounds.reduce((rSum, r) => rSum + r.matches.filter((m) => m.finished).length, 0),
    0
  );
  const photoSessionsCount = tournaments.filter((t) => (t.photos?.length || 0) > 0).length;
  const totalPhotosCount = tournaments.reduce((sum, t) => sum + (t.photos?.length || 0), 0);

  const handleSaveProfile = () => {
    haptic();
    const trimmedName = name.trim();
    updateProfile({ name: trimmedName || name, username, clubName });
    if (trimmedName) {
      fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmedName }),
      }).catch(() => {});
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <AppShell title={isId ? 'CourtPlay · Profil' : 'CourtPlay · Profile'}>
      <div className="space-y-5">
        {/* Organizer Card */}
        <div className="rounded-3xl bg-gradient-to-br from-[#1C1C1C] via-[#141414] to-[#0C0C0C] p-5 text-[#F5F7F2] shadow-lg border border-[#A3CE14]/45">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/brand/logo-mark.png"
                alt="CourtPlay"
                className="h-14 w-14 shrink-0 rounded-2xl object-contain bg-[#242E0B] p-2 ring-2 ring-[#A3CE14]"
              />
              <div className="min-w-0">
                <h1 className="font-display text-lg font-extrabold truncate">{profile.name}</h1>
                <p className="text-xs text-[#D7F462] truncate">
                  @{profile.username} · {profile.clubName}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#A3CE14] px-3 py-1 text-xs font-extrabold text-[#0C0C0C] shrink-0">
              {user?.role === 'admin' ? 'Admin' : 'Organizer'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-black/35 p-3 text-center">
            <div>
              <p className="font-display text-xl font-extrabold text-[#D7F462]">{padelCount}</p>
              <p className="text-[11px] opacity-80">Padel</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D7F462]">{badmintonCount}</p>
              <p className="text-[11px] opacity-80">Badminton</p>
            </div>
            <div>
              <p className="font-display text-xl font-extrabold text-[#D7F462]">{totalMatches}</p>
              <p className="text-[11px] opacity-80">{isId ? 'Match Selesai' : 'Matches Played'}</p>
            </div>
          </div>
        </div>

        {user?.role === 'admin' && (
          <Link
            href="/admin"
            onClick={() => haptic()}
            className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--primary)]/50 bg-[var(--primary-soft)] p-4 shadow-xs"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-fg)]">
                <Shield className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-[var(--primary)]">
                  {isId ? 'Dashboard Admin' : 'Admin Dashboard'}
                </span>
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  {isId
                    ? 'Pengguna, analitik, turnamen & penyimpanan'
                    : 'Users, analytics, tournaments & storage'}
                </span>
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-[var(--primary)]" />
          </Link>
        )}

        <Link
          href="/profile/stats"
          onClick={() => haptic()}
          className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--gold)] bg-[var(--gold-soft)] p-4"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-fg)]">
              <BarChart3 className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-[var(--primary)]">
                {isId ? 'Statistik' : 'Statistics'}
              </span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {isId ? 'Pemain & lapangan' : 'Players & courts'}
              </span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--primary)]" />
        </Link>

        <Link
          href="/profile/documentation"
          onClick={() => haptic()}
          className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 shadow-xs"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <Camera className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-[var(--text-primary)]">
                {isId ? 'Galeri Dokumentasi' : 'Documentation Gallery'}
              </span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {totalPhotosCount} {isId ? 'foto' : 'photos'} · {photoSessionsCount}{' '}
                {isId ? 'turnamen' : 'tournaments'}
              </span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
        </Link>

        <button
          type="button"
          onClick={() => {
            haptic();
            setShowRecapModal(true);
          }}
          className="flex w-full items-center justify-between gap-3 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 text-left shadow-xs active:scale-[0.99] transition"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-fg)]">
              <Sparkles className="h-5 w-5 text-[var(--gold)]" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-[var(--text-primary)]">
                {isId ? 'Buat Story Recap (SG)' : 'Create Recap Story (SG)'}
              </span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {isId
                  ? 'Export PNG transparan jumlah match, pemain & venue'
                  : 'Transparent PNG with monthly matches, players & venue'}
              </span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
        </button>

        {/* Profile Form */}
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <User className="h-4.5 w-4.5 text-[var(--primary)]" />
            {isId ? 'Profil Organizer' : 'Organizer Profile'}
          </h2>

          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                {isId ? 'Nama Tampilan' : 'Display Name'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Klub Utama' : 'Home Club'}
                </label>
                <input
                  type="text"
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveProfile}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[var(--primary-fg)]"
          >
            {savedNotice ? <Check className="h-4 w-4" /> : null}
            {savedNotice
              ? isId
                ? 'Profil Tersimpan!'
                : 'Profile Saved!'
              : isId
              ? 'Simpan Profil'
              : 'Save Profile'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            haptic();
            logout();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] py-3.5 text-xs font-bold text-[var(--danger)]"
        >
          <LogOut className="h-4 w-4" />
          {isId ? 'Keluar Akun Organizer' : 'Sign Out'}
        </button>
      </div>

      {showRecapModal && (
        <ProfileRecapShareModal
          tournaments={tournaments}
          onClose={() => setShowRecapModal(false)}
        />
      )}
    </AppShell>
  );
}
