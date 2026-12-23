'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, LogIn, Mail, Moon, Sun } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, hydrated, login, settings, updateSettings, haptic } = useApp();
  const isId = settings.language === 'id';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace('/');
    }
  }, [hydrated, isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    haptic();
    setError('');
    setSubmitting(true);
    const res = await login(email.trim(), password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || (isId ? 'Email atau kata sandi salah.' : 'Invalid email or password.'));
      return;
    }
    router.replace('/');
  };

  return (
    <div className="min-h-dvh w-full flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] cp-court-pattern">
      {/* Compact top bar */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-5 pb-2">
        <Link
          href="/"
          onClick={() => haptic()}
          className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--primary)] transition"
        >
          ← {isId ? 'Beranda' : 'Home'}
        </Link>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              haptic();
              updateSettings({ language: isId ? 'en' : 'id' });
            }}
            className="rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)] hover:border-[var(--primary)] transition"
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
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--primary)] transition"
          >
            {settings.theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-2xl space-y-5 animate-mc-pop">
          <div className="text-center space-y-2.5">
            <img
              src="/brand/logo-stacked.png"
              alt="CourtPlay"
              className="mx-auto h-20 w-auto object-contain"
            />
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                {isId ? 'Masuk ke CourtPlay' : 'Sign in to CourtPlay'}
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {isId
                  ? 'Kelola turnamen, skor langsung, dan statistik komunitasmu.'
                  : 'Manage tournaments, live scoring, and community stats.'}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)] text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-email"
                className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Email
              </label>
              <div className="relative mt-1">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoCapitalize="none"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@community.com"
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-4 py-3 text-base sm:text-sm font-medium outline-none focus:border-[var(--primary)] transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
              >
                {isId ? 'Kata Sandi' : 'Password'}
              </label>
              <div className="relative mt-1">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isId ? 'Masukkan kata sandi' : 'Enter your password'}
                  className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] pl-10 pr-11 py-3 text-base sm:text-sm font-medium outline-none focus:border-[var(--primary)] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={isId ? 'Tampilkan kata sandi' : 'Toggle password visibility'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--cta-bg)] py-3.5 text-sm font-extrabold text-[var(--cta-fg)] shadow-lg hover:bg-[var(--cta-hover)] disabled:opacity-60 transition cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {submitting
                ? isId
                  ? 'Memproses...'
                  : 'Signing in...'
                : isId
                ? 'Masuk'
                : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-xs text-[var(--text-secondary)]">
            {isId ? 'Belum punya akun?' : "Don't have an account?"}{' '}
            <Link
              href="/register"
              onClick={() => haptic()}
              className="font-bold text-[var(--primary)] hover:underline"
            >
              {isId ? 'Daftar Gratis' : 'Create Account'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
