'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, Home, Settings, Shield, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import SettingsModal from './SettingsModal';
import PullToRefresh from './PullToRefresh';

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
  hideBottomNav?: boolean;
  publicMode?: boolean;
  rightActions?: React.ReactNode;
}

export default function AppShell({
  children,
  title,
  showBack = false,
  hideBottomNav = false,
  publicMode = false,
  rightActions,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, hydrated, setOpenSettings, settings, haptic, refreshTournaments } =
    useApp();

  const isId = settings.language === 'id';

  useEffect(() => {
    if (!publicMode && hydrated && !isAuthenticated) {
      router.replace('/login');
    }
  }, [publicMode, hydrated, isAuthenticated, router]);

  const handlePullRefresh = async () => {
    window.dispatchEvent(new CustomEvent('courtplay:refresh'));
    await refreshTournaments();
    router.refresh();
  };

  if (!publicMode && (!hydrated || !isAuthenticated)) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] cp-court-pattern">
        <div className="h-12 w-12 rounded-full border-4 border-[var(--border-warm)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  const navItems = [
    {
      href: '/',
      label: isId ? 'Beranda' : 'Home',
      icon: Home,
      active:
        pathname === '/' ||
        pathname.startsWith('/padel') ||
        pathname.startsWith('/badminton') ||
        pathname.startsWith('/tournament') ||
        pathname.startsWith('/create-tournament'),
    },
    {
      href: '/profile',
      label: isId ? 'Profil' : 'Profile',
      icon: User,
      active: pathname.startsWith('/profile'),
    },
    ...(user?.role === 'admin'
      ? [
          {
            href: '/admin',
            label: 'Admin',
            icon: Shield,
            active: pathname.startsWith('/admin'),
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] cp-court-pattern">
      {/* Top Header */}
      <header className="sticky top-0 z-30 w-full border-b border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-15 w-full max-w-2xl items-center justify-between gap-2 px-3 sm:px-4">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {showBack && !publicMode && (
              <button
                type="button"
                onClick={() => {
                  haptic();
                  router.back();
                }}
                aria-label={isId ? 'Kembali' : 'Back'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <Link
              href={publicMode ? '#' : '/'}
              onClick={(e) => {
                if (publicMode) e.preventDefault();
                else haptic();
              }}
              className="flex items-center gap-2.5 min-w-0 flex-1"
            >
              <img
                src="/brand/logo-mark.png"
                alt="CourtPlay"
                className="h-8 w-8 shrink-0 rounded-lg bg-[#0C0C0C] p-1 object-contain ring-1 ring-[var(--border-warm)]"
              />
              <div className="min-w-0 flex-1">
                <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)] truncate">
                  {title || 'CourtPlay'}
                </span>
                {!title && (
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] leading-none text-[var(--primary)] truncate">
                    {isId ? 'Manajer Turnamen' : 'Tournament Manager'}
                  </p>
                )}
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {rightActions}
            {!publicMode && (
              <button
                type="button"
                onClick={() => {
                  haptic();
                  setOpenSettings(true);
                }}
                aria-label={isId ? 'Pengaturan' : 'Settings'}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content with Pull-to-Refresh */}
      <PullToRefresh
        onRefresh={handlePullRefresh}
        isId={isId}
        haptic={haptic}
        disabled={pathname === '/create-tournament'}
      >
        <main
          className={`mx-auto w-full max-w-2xl flex-1 overflow-x-clip px-3 sm:px-4 pt-4 ${
            hideBottomNav ? 'pb-10' : 'pb-24'
          }`}
        >
          {children}
        </main>
      </PullToRefresh>

      {/* Bottom Navigation Bar */}
      {!hideBottomNav && !publicMode && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex h-16 max-w-2xl items-center justify-around px-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => haptic()}
                  className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition ${
                    item.active
                      ? 'text-[var(--primary)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <div
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                      item.active ? 'bg-[var(--primary-soft)]' : ''
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span className="text-[11px]">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      <SettingsModal />
    </div>
  );
}
