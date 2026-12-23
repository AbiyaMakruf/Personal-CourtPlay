'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Camera,
  Check,
  Database,
  ExternalLink,
  Eye,
  HardDrive,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import SelectField from '@/components/SelectField';
import { useApp } from '@/context/AppContext';

type AdminTab = 'overview' | 'users' | 'analytics' | 'tournaments';
type RoleFilter = 'all' | 'user' | 'admin';
type SportFilter = 'all' | 'padel' | 'badminton';

interface AdminOverview {
  totalUsers?: number;
  activeUsers?: number;
  signups7d?: number;
  signups30d?: number;
  totalTournaments?: number;
  padelTournaments?: number;
  badmintonTournaments?: number;
  finishedMatches?: number;
  totalPhotos?: number;
}

interface StorageStatsResponse {
  blob: {
    configured: boolean;
    usedBytes: number;
    limitBytes: number;
    fileCount: number;
    error?: string;
  };
  database: {
    configured: boolean;
    usedBytes: number;
    limitBytes: number;
    tournamentCount: number;
    error?: string;
  };
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  isActive: boolean;
  createdAt?: string;
  padelCount?: number;
  badmintonCount?: number;
  tournamentCount?: number;
}

interface VisitStats {
  configured: boolean;
  error?: string;
  totals?: {
    views: number;
    uniq: number;
    uniq_1d: number;
    uniq_7d: number;
    uniq_30d: number;
    views_1d: number;
    new_visitors: number;
    since: string | null;
  };
  daily?: { d: string; views: number; uniq: number }[];
  pages?: { path: string; views: number }[];
  devices?: { device: string; uniq: number }[];
  returning?: number;
}

interface AdminTournament {
  id: string;
  name: string;
  sport?: 'padel' | 'badminton';
  format?: string;
  status?: string;
  date?: string;
  location?: string;
  ownerName?: string;
  ownerEmail?: string;
  playerCount?: number;
  photoCount?: number;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function Bars({
  items,
  color = 'var(--primary)',
}: {
  items: { label: string; value: number }[];
  color?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-1.5">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2 text-[11px]">
          <span className="w-20 shrink-0 truncate font-semibold text-[var(--text-secondary)]">
            {it.label}
          </span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${(it.value / max) * 100}%`, background: color }}
            />
          </div>
          <span className="w-9 shrink-0 text-right font-bold">{it.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const { user, isAuthenticated, hydrated, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  // Overview & Storage
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [storageStats, setStorageStats] = useState<StorageStatsResponse | null>(null);
  const [storageLoading, setStorageLoading] = useState(false);

  // Users
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [userError, setUserError] = useState<string | null>(null);

  // User Create / Edit modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<'user' | 'admin'>('user');
  const [formActive, setFormActive] = useState(true);
  const [formPassword, setFormPassword] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete User modal
  const [deleteUserTarget, setDeleteUserTarget] = useState<AdminUser | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  // Analytics
  const [visits, setVisits] = useState<VisitStats | null>(null);
  const [visitsLoading, setVisitsLoading] = useState(false);

  // Tournaments
  const [adminTournaments, setAdminTournaments] = useState<AdminTournament[]>([]);
  const [tournamentsLoading, setTournamentsLoading] = useState(false);
  const [tournamentSearch, setTournamentSearch] = useState('');
  const [sportFilter, setSportFilter] = useState<SportFilter>('all');
  const [deleteTournamentTarget, setDeleteTournamentTarget] = useState<AdminTournament | null>(
    null
  );
  const [deletingTournament, setDeletingTournament] = useState(false);

  // Role guard
  useEffect(() => {
    if (hydrated && isAuthenticated && user?.role !== 'admin') {
      router.replace('/');
    }
  }, [hydrated, isAuthenticated, user, router]);

  const isAdmin = hydrated && isAuthenticated && user?.role === 'admin';

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setStorageLoading(true);
    try {
      const [ovRes, stRes] = await Promise.all([
        fetch('/api/admin/overview', { cache: 'no-store' }),
        fetch('/api/storage-stats', { cache: 'no-store' }),
      ]);
      if (ovRes.ok) {
        const data = await ovRes.json();
        setOverview(data as AdminOverview);
      }
      if (stRes.ok) {
        const stData = await stRes.json();
        setStorageStats(stData as StorageStatsResponse);
      }
    } catch {
      // ignore
    } finally {
      setOverviewLoading(false);
      setStorageLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async (q: string, role: RoleFilter) => {
    setUsersLoading(true);
    setUserError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (role !== 'all') params.set('role', role);
      const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        setUserError(isId ? 'Gagal memuat daftar pengguna.' : 'Failed to load users.');
        return;
      }
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : Array.isArray(data?.users) ? data.users : []);
    } catch {
      setUserError(isId ? 'Gagal memuat daftar pengguna.' : 'Failed to load users.');
    } finally {
      setUsersLoading(false);
    }
  }, [isId]);

  const loadVisits = useCallback(async () => {
    setVisitsLoading(true);
    try {
      const res = await fetch('/api/visit', { cache: 'no-store' });
      if (res.ok) {
        setVisits((await res.json()) as VisitStats);
      } else {
        setVisits({ configured: true, error: 'unauthorized' });
      }
    } catch {
      setVisits({ configured: true, error: 'failed' });
    } finally {
      setVisitsLoading(false);
    }
  }, []);

  const loadTournaments = useCallback(async (sport: SportFilter, q: string) => {
    setTournamentsLoading(true);
    try {
      const params = new URLSearchParams();
      if (sport !== 'all') params.set('sport', sport);
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/admin/tournaments?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setAdminTournaments(
        Array.isArray(data) ? data : Array.isArray(data?.tournaments) ? data.tournaments : []
      );
    } catch {
      // ignore
    } finally {
      setTournamentsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    if (activeTab === 'overview') {
      loadOverview();
    } else if (activeTab === 'users') {
      loadUsers(userSearch, roleFilter);
    } else if (activeTab === 'analytics') {
      loadVisits();
    } else if (activeTab === 'tournaments') {
      loadTournaments(sportFilter, tournamentSearch);
    }
  }, [
    isAdmin,
    activeTab,
    loadOverview,
    loadUsers,
    loadVisits,
    loadTournaments,
    userSearch,
    roleFilter,
    sportFilter,
    tournamentSearch,
  ]);

  useEffect(() => {
    if (!isAdmin) return;
    const handleRefresh = () => {
      if (activeTab === 'overview') loadOverview();
      else if (activeTab === 'users') loadUsers(userSearch, roleFilter);
      else if (activeTab === 'analytics') loadVisits();
      else if (activeTab === 'tournaments') loadTournaments(sportFilter, tournamentSearch);
    };
    window.addEventListener('courtplay:refresh', handleRefresh);
    return () => window.removeEventListener('courtplay:refresh', handleRefresh);
  }, [
    isAdmin,
    activeTab,
    loadOverview,
    loadUsers,
    loadVisits,
    loadTournaments,
    userSearch,
    roleFilter,
    sportFilter,
    tournamentSearch,
  ]);

  const openCreateUser = () => {
    haptic();
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormRole('user');
    setFormActive(true);
    setFormPassword('');
    setFormError(null);
    setShowUserModal(true);
  };

  const openEditUser = (u: AdminUser) => {
    haptic();
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormRole(u.role);
    setFormActive(u.isActive !== false);
    setFormPassword('');
    setFormError(null);
    setShowUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formSaving) return;
    const cleanName = formName.trim();
    const cleanEmail = formEmail.trim().toLowerCase();
    if (!cleanName || !cleanEmail) {
      setFormError(isId ? 'Nama dan email wajib diisi.' : 'Name and email are required.');
      return;
    }
    if (!editingUser && formPassword.length < 6) {
      setFormError(
        isId ? 'Password minimal 6 karakter.' : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (editingUser && formPassword && formPassword.length < 6) {
      setFormError(
        isId ? 'Password baru minimal 6 karakter.' : 'New password must be at least 6 characters.'
      );
      return;
    }

    setFormSaving(true);
    setFormError(null);
    haptic();
    try {
      const url = editingUser ? `/api/admin/users/${editingUser.id}` : '/api/admin/users';
      const method = editingUser ? 'PATCH' : 'POST';
      const body: Record<string, unknown> = {
        name: cleanName,
        email: cleanEmail,
        role: formRole,
      };
      if (editingUser) {
        if (editingUser.id !== user?.id) {
          body.isActive = formActive;
        }
        if (formPassword) {
          body.password = formPassword;
        }
      } else {
        body.password = formPassword;
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(
          data?.error ||
            (isId ? 'Gagal menyimpan pengguna.' : 'Failed to save user.')
        );
        return;
      }
      setShowUserModal(false);
      await loadUsers(userSearch, roleFilter);
    } catch {
      setFormError(isId ? 'Terjadi kesalahan jaringan.' : 'Network error occurred.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserTarget || deletingUser) return;
    setDeletingUser(true);
    haptic([12, 24]);
    try {
      const res = await fetch(`/api/admin/users/${deleteUserTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDeleteUserTarget(null);
        await loadUsers(userSearch, roleFilter);
      }
    } finally {
      setDeletingUser(false);
    }
  };

  const handleDeleteTournament = async () => {
    if (!deleteTournamentTarget || deletingTournament) return;
    setDeletingTournament(true);
    haptic([12, 24]);
    try {
      const res = await fetch(`/api/admin/tournaments/${deleteTournamentTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDeleteTournamentTarget(null);
        await loadTournaments(sportFilter, tournamentSearch);
      }
    } finally {
      setDeletingTournament(false);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    [
      { id: 'overview', label: isId ? 'Ringkasan' : 'Overview', icon: Shield },
      { id: 'users', label: isId ? 'Pengguna' : 'Users', icon: Users },
      { id: 'analytics', label: isId ? 'Analitik' : 'Analytics', icon: BarChart3 },
      { id: 'tournaments', label: isId ? 'Turnamen' : 'Tournaments', icon: Trophy },
    ];

  return (
    <AppShell title="CourtPlay · Admin">
      {!hydrated || !isAuthenticated || user?.role !== 'admin' ? (
        <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3 text-center">
          <div className="h-10 w-10 rounded-full border-4 border-[var(--border-warm)] border-t-[var(--primary)] animate-spin" />
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            {isId ? 'Memeriksa akses admin...' : 'Verifying admin access...'}
          </p>
        </div>
      ) : (
        <div className="space-y-4 pb-6">
          {/* Header Banner */}
          <div className="rounded-3xl bg-gradient-to-br from-[#1C1C1C] via-[#141414] to-[#0C0C0C] p-4 text-[#F5F7F2] border border-[#A3CE14]/45 shadow-md">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#A3CE14] text-[#0C0C0C]">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-base font-extrabold truncate">
                    {isId ? 'Panel Admin CourtPlay' : 'CourtPlay Admin Panel'}
                  </h1>
                  <p className="text-[11px] text-[#D7F462] truncate">
                    {isId
                      ? 'Kelola pengguna, analitik, turnamen & penyimpanan'
                      : 'Manage users, analytics, tournaments & storage'}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[#A3CE14]/20 border border-[#A3CE14]/50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#D7F462]">
                ADMIN
              </span>
            </div>
          </div>

          {/* Scrollable 4-Tab Bar */}
          <div className="flex gap-1.5 overflow-x-auto rounded-2xl bg-[var(--bg-elevated)] p-1 no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    haptic();
                    setActiveTab(tab.id);
                  }}
                  className={`flex shrink-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    label: isId ? 'Total Pengguna' : 'Total Users',
                    value: overview?.totalUsers ?? '—',
                    sub: `${overview?.activeUsers ?? 0} ${isId ? 'aktif' : 'active'}`,
                    icon: Users,
                  },
                  {
                    label: isId ? 'Pengguna Aktif' : 'Active Users',
                    value: overview?.activeUsers ?? '—',
                    sub: isId ? 'Akun aktif' : 'Active accounts',
                    icon: UserCheck,
                  },
                  {
                    label: isId ? 'Daftar (7h / 30h)' : 'Signups (7d / 30d)',
                    value: `${overview?.signups7d ?? 0} / ${overview?.signups30d ?? 0}`,
                    sub: isId ? 'Pengguna baru' : 'New signups',
                    icon: UserPlus,
                  },
                  {
                    label: isId ? 'Total Turnamen' : 'Total Tournaments',
                    value: overview?.totalTournaments ?? '—',
                    sub: `P: ${overview?.padelTournaments ?? 0} · B: ${overview?.badmintonTournaments ?? 0}`,
                    icon: Trophy,
                  },
                  {
                    label: isId ? 'Match Selesai' : 'Finished Matches',
                    value: overview?.finishedMatches ?? '—',
                    sub: isId ? 'Semua turnamen' : 'All tournaments',
                    icon: Check,
                  },
                  {
                    label: isId ? 'Total Foto' : 'Total Photos',
                    value: overview?.totalPhotos ?? '—',
                    sub: isId ? 'Dokumentasi tersimpan' : 'Stored documentation',
                    icon: Camera,
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <div
                      key={kpi.label}
                      className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[var(--text-muted)] truncate">
                          {kpi.label}
                        </span>
                        <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                      </div>
                      <p className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                        {overviewLoading && !overview ? '…' : kpi.value}
                      </p>
                      <p className="text-[10px] font-semibold text-[var(--text-secondary)]">
                        {kpi.sub}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Database & Storage Usage */}
              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                    <HardDrive className="h-4 w-4 text-[var(--primary)]" />
                    {isId ? 'Database & Penyimpanan' : 'Database & Storage Usage'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      loadOverview();
                    }}
                    aria-label={isId ? 'Muat ulang penyimpanan' : 'Refresh storage usage'}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--primary)] transition"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        storageLoading || overviewLoading ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                </div>

                {storageLoading && !storageStats ? (
                  <div className="space-y-2.5 animate-pulse">
                    <div className="h-14 rounded-2xl bg-[var(--bg-surface-soft)]" />
                    <div className="h-14 rounded-2xl bg-[var(--bg-surface-soft)]" />
                  </div>
                ) : storageStats ? (
                  <div className="space-y-3">
                    {/* Neon Postgres */}
                    {(() => {
                      const { configured, usedBytes, limitBytes, tournamentCount, error } =
                        storageStats.database;
                      const pct = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
                      const barColor =
                        pct >= 90
                          ? 'bg-[var(--danger)]'
                          : pct >= 70
                          ? 'bg-[var(--warning)]'
                          : 'bg-gradient-to-r from-[var(--primary)] to-[var(--gold)]';
                      return (
                        <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-1.5 font-bold">
                              <Database className="h-3.5 w-3.5 text-[var(--primary)]" />
                              Neon Postgres
                            </span>
                            <span className="font-extrabold text-[var(--primary)]">
                              {configured
                                ? `${formatBytes(usedBytes)} / ${formatBytes(limitBytes)}`
                                : isId
                                ? 'Lokal saja'
                                : 'Local only'}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                              style={{
                                width: `${configured ? Math.max(pct > 0 ? 2 : 0, pct) : 0}%`,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                            <span>
                              {error
                                ? error
                                : `${tournamentCount} ${isId ? 'turnamen di database' : 'tournaments in DB'}`}
                            </span>
                            {configured && <span className="font-bold">{pct.toFixed(1)}%</span>}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Vercel Blob */}
                    {(() => {
                      const { configured, usedBytes, limitBytes, fileCount, error } =
                        storageStats.blob;
                      const pct = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
                      const barColor =
                        pct >= 90
                          ? 'bg-[var(--danger)]'
                          : pct >= 70
                          ? 'bg-[var(--warning)]'
                          : 'bg-gradient-to-r from-[var(--primary)] to-[var(--gold)]';
                      return (
                        <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-1.5 font-bold">
                              <ImageIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
                              Vercel Blob
                            </span>
                            <span className="font-extrabold text-[var(--primary)]">
                              {configured
                                ? `${formatBytes(usedBytes)} / ${formatBytes(limitBytes)}`
                                : isId
                                ? 'Belum aktif'
                                : 'Not configured'}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                              style={{
                                width: `${configured ? Math.max(pct > 0 ? 2 : 0, pct) : 0}%`,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                            <span>
                              {error
                                ? error
                                : `${fileCount} ${isId ? 'foto tersimpan' : 'stored files'}`}
                            </span>
                            {configured && <span className="font-bold">{pct.toFixed(1)}%</span>}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* USERS TAB */}
          {activeTab === 'users' && (
            <div className="space-y-3">
              {/* Controls */}
              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder={isId ? 'Cari nama atau email...' : 'Search name or email...'}
                      className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2 pl-9 pr-8 text-base sm:text-xs font-medium outline-none focus:border-[var(--primary)]"
                    />
                    {userSearch && (
                      <button
                        type="button"
                        onClick={() => setUserSearch('')}
                        aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={openCreateUser}
                    className="flex shrink-0 items-center gap-1 rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-extrabold text-[var(--primary-fg)] active:scale-95 transition"
                  >
                    <Plus className="h-4 w-4" />
                    {isId ? 'Tambah' : 'Add User'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <SelectField
                    aria-label={isId ? 'Filter peran' : 'Filter by role'}
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
                    wrapperClassName="flex-1"
                    compact
                    className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs font-bold outline-none"
                  >
                    <option value="all">{isId ? 'Semua Peran' : 'All Roles'}</option>
                    <option value="user">{isId ? 'Pengguna (User)' : 'User'}</option>
                    <option value="admin">Admin</option>
                  </SelectField>
                  <span className="shrink-0 text-[11px] font-bold text-[var(--text-muted)]">
                    {users.length} {isId ? 'pengguna' : 'users'}
                  </span>
                </div>
              </div>

              {userError && (
                <p className="rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 text-xs font-bold text-[var(--danger)]">
                  {userError}
                </p>
              )}

              {usersLoading && users.length === 0 ? (
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-24 rounded-3xl bg-[var(--bg-surface)]" />
                  <div className="h-24 rounded-3xl bg-[var(--bg-surface)]" />
                </div>
              ) : users.length === 0 ? (
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                  {isId ? 'Tidak ada pengguna ditemukan.' : 'No users found.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {users.map((u) => {
                    const isSelf = u.id === user?.id;
                    const active = u.isActive !== false;
                    return (
                      <div
                        key={u.id}
                        className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-display text-sm font-extrabold truncate">
                                {u.name}
                              </p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                  u.role === 'admin'
                                    ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {u.role === 'admin' ? 'ADMIN' : 'USER'}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                  active
                                    ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                    : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                                }`}
                              >
                                {active
                                  ? isId
                                    ? 'Aktif'
                                    : 'Active'
                                  : isId
                                  ? 'Nonaktif'
                                  : 'Suspended'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--text-secondary)] truncate">
                              {u.email}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditUser(u)}
                              aria-label={isId ? `Edit ${u.name}` : `Edit ${u.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => {
                                haptic();
                                setDeleteUserTarget(u);
                              }}
                              aria-label={isId ? `Hapus ${u.name}` : `Delete ${u.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)] disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-warm)] pt-2 text-[11px] text-[var(--text-muted)]">
                          <div className="flex items-center gap-2.5 font-semibold">
                            <span>Padel: {u.padelCount ?? 0}</span>
                            <span>·</span>
                            <span>Badminton: {u.badmintonCount ?? 0}</span>
                          </div>
                          {u.createdAt && (
                            <span>
                              {isId ? 'Gabung' : 'Joined'}{' '}
                              {new Date(u.createdAt).toLocaleDateString(isId ? 'id-ID' : 'en-US')}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ANALYTICS TAB */}
          {activeTab === 'analytics' && (
            <div className="space-y-4">
              {visitsLoading && !visits ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-32 rounded-3xl bg-[var(--bg-surface)]" />
                  <div className="h-44 rounded-3xl bg-[var(--bg-surface)]" />
                </div>
              ) : !visits || !visits.configured || visits.error || !visits.totals ? (
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                  {isId
                    ? 'Data analitik website belum tersedia.'
                    : 'Website analytics data unavailable.'}
                </div>
              ) : (
                <>
                  {/* Totals */}
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                        <Eye className="h-4 w-4 text-[var(--primary)]" />
                        {isId ? 'Pengunjung Website' : 'Website Visitors'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          haptic();
                          loadVisits();
                        }}
                        aria-label={isId ? 'Muat ulang analitik' : 'Refresh analytics'}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${visitsLoading ? 'animate-spin' : ''}`}
                        />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { l: isId ? 'Total Page Views' : 'Total Views', v: visits.totals.views },
                        { l: isId ? 'Unik (24 Jam)' : 'Unique (1d)', v: visits.totals.uniq_1d },
                        { l: isId ? 'Unik (7 Hari)' : 'Unique (7d)', v: visits.totals.uniq_7d },
                        { l: isId ? 'Unik (30 Hari)' : 'Unique (30d)', v: visits.totals.uniq_30d },
                        { l: isId ? 'Pengunjung Unik' : 'All-Time Unique', v: visits.totals.uniq },
                        {
                          l: isId ? 'Pengunjung Kembali' : 'Returning Visitors',
                          v: visits.returning ?? 0,
                        },
                      ].map((item) => (
                        <div
                          key={item.l}
                          className="rounded-2xl bg-[var(--bg-surface-soft)] p-3 text-center"
                        >
                          <p className="font-display text-xl font-extrabold text-[var(--primary)]">
                            {item.v}
                          </p>
                          <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                            {item.l}
                          </p>
                        </div>
                      ))}
                    </div>
                    {visits.totals.since && (
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {isId ? 'Dihitung sejak' : 'Tracking since'}{' '}
                        {new Date(visits.totals.since).toLocaleDateString(
                          isId ? 'id-ID' : 'en-US'
                        )}
                      </p>
                    )}
                  </div>

                  {/* Mobile vs Desktop */}
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                      <Smartphone className="h-4 w-4 text-[var(--primary)]" />
                      {isId ? 'Mobile vs Desktop' : 'Mobile vs Desktop'}
                    </h2>
                    <Bars
                      items={(visits.devices || []).map((x) => ({
                        label:
                          x.device === 'mobile'
                            ? isId
                              ? 'HP / Mobile'
                              : 'Mobile'
                            : isId
                            ? 'Desktop / PC'
                            : 'Desktop',
                        value: x.uniq,
                      }))}
                    />
                  </div>

                  {/* 14-day chart */}
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                      <BarChart3 className="h-4 w-4 text-[var(--primary)]" />
                      {isId ? '14 Hari Terakhir (Unik)' : 'Last 14 Days (Unique)'}
                    </h2>
                    <Bars
                      items={(visits.daily || []).map((x) => ({ label: x.d, value: x.uniq }))}
                    />
                  </div>

                  {/* Top Pages */}
                  <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                      <Eye className="h-4 w-4 text-[var(--primary)]" />
                      {isId ? 'Halaman Terpopuler' : 'Top Pages'}
                    </h2>
                    <Bars
                      items={(visits.pages || []).map((x) => ({ label: x.path, value: x.views }))}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* TOURNAMENTS TAB */}
          {activeTab === 'tournaments' && (
            <div className="space-y-3">
              {/* Filter Bar */}
              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: isId ? 'Semua' : 'All' },
                      { id: 'padel', label: 'Padel' },
                      { id: 'badminton', label: 'Badminton' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        haptic();
                        setSportFilter(opt.id);
                      }}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                        sportFilter === opt.id
                          ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                          : 'border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={tournamentSearch}
                    onChange={(e) => setTournamentSearch(e.target.value)}
                    placeholder={
                      isId
                        ? 'Cari turnamen atau pemilik...'
                        : 'Search tournament or owner...'
                    }
                    className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2 pl-9 pr-8 text-base sm:text-xs font-medium outline-none focus:border-[var(--primary)]"
                  />
                  {tournamentSearch && (
                    <button
                      type="button"
                      onClick={() => setTournamentSearch('')}
                      aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {tournamentsLoading && adminTournaments.length === 0 ? (
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-28 rounded-3xl bg-[var(--bg-surface)]" />
                  <div className="h-28 rounded-3xl bg-[var(--bg-surface)]" />
                </div>
              ) : adminTournaments.length === 0 ? (
                <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                  {isId ? 'Tidak ada turnamen ditemukan.' : 'No tournaments found.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {adminTournaments.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-display text-sm font-extrabold truncate">
                              {t.name}
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                t.sport === 'badminton'
                                  ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                                  : 'bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/30'
                              }`}
                            >
                              {t.sport === 'badminton' ? 'BADMINTON' : 'PADEL'}
                            </span>
                            {t.status && (
                              <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--text-secondary)]">
                                {t.status}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] truncate">
                            {t.format ? t.format.replace(/_/g, ' ') : '—'}
                            {t.ownerName || t.ownerEmail
                              ? ` · ${t.ownerName || ''}${t.ownerEmail ? ` (${t.ownerEmail})` : ''}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            href={`/live/${t.id}`}
                            onClick={() => haptic()}
                            aria-label={isId ? `Buka live ${t.name}` : `Open live ${t.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              haptic();
                              setDeleteTournamentTarget(t);
                            }}
                            aria-label={isId ? `Hapus ${t.name}` : `Delete ${t.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-warm)] pt-2 text-[11px] text-[var(--text-muted)]">
                        <div className="flex items-center gap-2.5 font-semibold">
                          <span>
                            {t.playerCount ?? 0} {isId ? 'pemain' : 'players'}
                          </span>
                          <span>·</span>
                          <span>
                            {t.photoCount ?? 0} {isId ? 'foto' : 'photos'}
                          </span>
                        </div>
                        {t.date && (
                          <span>
                            {new Date(t.date).toLocaleDateString(isId ? 'id-ID' : 'en-US')}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT USER MODAL */}
      {showUserModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4">
          <form
            onSubmit={handleSaveUser}
            className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-3.5 animate-mc-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold">
                {editingUser
                  ? isId
                    ? 'Edit Pengguna'
                    : 'Edit User'
                  : isId
                  ? 'Tambah Pengguna Baru'
                  : 'Create New User'}
              </h3>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-[11px] font-bold text-[var(--danger)]">
                {formError}
              </p>
            )}

            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Nama' : 'Name'}
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-base sm:text-sm outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-base sm:text-sm outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Peran' : 'Role'}
                </label>
                <SelectField
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as 'user' | 'admin')}
                  wrapperClassName="mt-1"
                  className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm font-semibold outline-none"
                >
                  <option value="user">{isId ? 'Pengguna (User)' : 'User'}</option>
                  <option value="admin">Admin</option>
                </SelectField>
              </div>

              {editingUser && (
                <div className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5">
                  <div>
                    <p className="text-xs font-bold">
                      {isId ? 'Status Akun' : 'Account Status'}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {editingUser.id === user?.id
                        ? isId
                          ? 'Tidak dapat menonaktifkan akun sendiri'
                          : 'Cannot suspend your own account'
                        : formActive
                        ? isId
                          ? 'Aktif (bisa login)'
                          : 'Active (can sign in)'
                        : isId
                        ? 'Nonaktif (dibekukan)'
                        : 'Suspended'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={editingUser.id === user?.id}
                    onClick={() => setFormActive((prev) => !prev)}
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition disabled:opacity-45 ${
                      formActive
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    }`}
                  >
                    {formActive
                      ? isId
                        ? 'Aktif'
                        : 'Active'
                      : isId
                      ? 'Nonaktif'
                      : 'Suspended'}
                  </button>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {editingUser
                    ? isId
                      ? 'Password Baru (Opsional)'
                      : 'New Password (Optional)'
                    : 'Password'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={
                    editingUser
                      ? isId
                        ? 'Kosongkan jika tidak diubah'
                        : 'Leave blank to keep current'
                      : isId
                      ? 'Min. 6 karakter'
                      : 'Min. 6 characters'
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-base sm:text-sm outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={formSaving}
                onClick={() => setShowUserModal(false)}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={formSaving}
                className="rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[var(--primary-fg)] disabled:opacity-60"
              >
                {formSaving
                  ? isId
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : editingUser
                  ? isId
                    ? 'Simpan'
                    : 'Save Changes'
                  : isId
                  ? 'Buat Pengguna'
                  : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE USER CONFIRMATION MODAL */}
      {deleteUserTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-xs rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">
                  {isId ? 'Hapus Pengguna?' : 'Delete User?'}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {isId
                    ? `Akun "${deleteUserTarget.name}" (${deleteUserTarget.email}) akan dihapus permanen.`
                    : `Account "${deleteUserTarget.name}" (${deleteUserTarget.email}) will be permanently deleted.`}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => setDeleteUserTarget(null)}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingUser}
                onClick={handleDeleteUser}
                className="rounded-xl bg-[var(--danger)] py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {deletingUser
                  ? isId
                    ? 'Menghapus...'
                    : 'Deleting...'
                  : isId
                  ? 'Hapus'
                  : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE TOURNAMENT CONFIRMATION MODAL */}
      {deleteTournamentTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-xs rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">
                  {isId ? 'Hapus Turnamen?' : 'Delete Tournament?'}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {isId
                    ? `Turnamen "${deleteTournamentTarget.name}" akan dihapus permanen.`
                    : `Tournament "${deleteTournamentTarget.name}" will be permanently deleted.`}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={deletingTournament}
                onClick={() => setDeleteTournamentTarget(null)}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingTournament}
                onClick={handleDeleteTournament}
                className="rounded-xl bg-[var(--danger)] py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {deletingTournament
                  ? isId
                    ? 'Menghapus...'
                    : 'Deleting...'
                  : isId
                  ? 'Hapus'
                  : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
