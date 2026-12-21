'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function NotFound() {
  const router = useRouter();
  const { settings, haptic } = useApp();
  const isId = settings.language === 'id';

  return (
    <main className="min-h-dvh w-full flex flex-col items-center justify-center px-4 py-10 bg-[var(--bg-page)] text-[var(--text-primary)] mc-net-pattern">
      {/* Brand Header */}
      <Link
        href="/"
        onClick={() => haptic()}
        className="mb-6 flex items-center gap-3 group"
      >
        <img
          src="/logo.jpeg"
          alt="MC Padel"
          className="h-12 w-12 rounded-full object-cover ring-2 ring-[var(--gold)] shadow-sm transition-transform group-hover:scale-105"
        />
        <div className="leading-tight">
          <span className="block font-display text-xl font-extrabold tracking-tight text-[var(--primary)]">
            MC Padel
          </span>
          <span className="block font-script text-sm text-[var(--text-secondary)]">
            {isId ? 'Komunitas Padel' : 'Padel Community'}
          </span>
        </div>
      </Link>

      {/* Main 404 Card */}
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-lg text-center animate-mc-pop">
        {/* Stylized Padel Court + Ball Illustration */}
        <div className="relative mx-auto mb-4 flex items-center justify-center">
          <svg
            viewBox="0 0 260 110"
            className="w-full max-w-[240px] h-auto"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Court Floor */}
            <rect
              x="24"
              y="22"
              width="196"
              height="68"
              rx="10"
              fill="var(--primary-soft)"
              stroke="var(--primary)"
              strokeWidth="2.5"
              strokeOpacity="0.4"
            />
            {/* Service Lines */}
            <line
              x1="62"
              y1="22"
              x2="62"
              y2="90"
              stroke="var(--border-strong)"
              strokeWidth="1.5"
            />
            <line
              x1="182"
              y1="22"
              x2="182"
              y2="90"
              stroke="var(--border-strong)"
              strokeWidth="1.5"
            />
            <line
              x1="62"
              y1="56"
              x2="182"
              y2="56"
              stroke="var(--border-strong)"
              strokeWidth="1.5"
            />
            {/* Center Net */}
            <line
              x1="122"
              y1="14"
              x2="122"
              y2="98"
              stroke="var(--gold)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="122"
              y1="14"
              x2="122"
              y2="98"
              stroke="var(--primary)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            {/* Out-of-bounds Ball Trajectory */}
            <path
              d="M 105 56 Q 158 10 236 30"
              stroke="var(--gold)"
              strokeWidth="2"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
            {/* Impact Spark outside court */}
            <circle
              cx="236"
              cy="30"
              r="14"
              fill="var(--gold-soft)"
              opacity="0.9"
            />
            {/* Padel Ball */}
            <circle
              cx="236"
              cy="30"
              r="8.5"
              fill="var(--gold)"
              stroke="var(--primary)"
              strokeWidth="1.8"
            />
            <path
              d="M 231 23.5 C 234 27, 234 33, 231 36.5"
              stroke="var(--bg-surface)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 241 23.5 C 238 27, 238 33, 241 36.5"
              stroke="var(--bg-surface)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Badge */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)]/40 bg-[var(--gold-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
          {isId ? 'Bola Keluar Lapangan' : 'Out of Bounds'}
        </span>

        {/* 404 Display */}
        <h1 className="mt-3 font-display text-6xl sm:text-7xl font-extrabold leading-none tracking-tight text-[var(--primary)]">
          404
        </h1>

        {/* Heading */}
        <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
          {isId ? 'Halaman Tidak Ditemukan' : 'Page Not Found'}
        </h2>

        {/* Description */}
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {isId
            ? 'Sepertinya pukulanmu melebar keluar kaca! Halaman atau turnamen yang kamu cari tidak tersedia atau sudah dipindahkan.'
            : "Looks like that shot bounced off the glass and out of the court! The page or tournament you are looking for doesn't exist or has been moved."}
        </p>

        {/* Actions */}
        <div className="mt-7 flex flex-col gap-3">
          <Link
            href="/"
            onClick={() => haptic()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--primary-hover)]"
          >
            <Home className="h-4 w-4" />
            {isId ? 'Kembali ke Beranda' : 'Back to Home'}
          </Link>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                haptic();
                router.back();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              <ArrowLeft className="h-4 w-4" />
              {isId ? 'Kembali' : 'Go Back'}
            </button>

            <Link
              href="/discover"
              onClick={() => haptic()}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              <Compass className="h-4 w-4" />
              {isId ? 'Jelajahi' : 'Discover'}
            </Link>
          </div>
        </div>
      </div>

      {/* Subtle Footer */}
      <p className="mt-6 text-xs font-medium text-[var(--text-muted)]">
        MC Padel &bull; mcpadel.my.id
      </p>
    </main>
  );
}
