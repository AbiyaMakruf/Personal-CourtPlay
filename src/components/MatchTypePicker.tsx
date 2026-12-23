'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Crown,
  GitBranch,
  Shuffle,
  Sliders,
  Sparkles,
  Trophy,
  User,
  Users,
  Shield,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  FORMAT_DEFINITIONS,
  FormatDefinition,
  TournamentFormatId,
} from '@/types/tournament';

interface MatchTypePickerProps {
  value: TournamentFormatId;
  onChange: (format: TournamentFormatId) => void;
  sport?: 'padel' | 'badminton';
}

interface CategoryGroup {
  id: string;
  labelEn: string;
  labelId: string;
  icon: React.ComponentType<{ className?: string }>;
  formatIds: TournamentFormatId[];
}

const MATCH_TYPE_CATEGORIES: CategoryGroup[] = [
  {
    id: 'americano',
    labelEn: 'Americano',
    labelId: 'Americano',
    icon: Shuffle,
    formatIds: ['americano', 'team_americano', 'mix_americano'],
  },
  {
    id: 'mexicano',
    labelEn: 'Mexicano',
    labelId: 'Mexicano',
    icon: Trophy,
    formatIds: ['mexicano', 'team_mexicano', 'mixicano'],
  },
  {
    id: 'koth',
    labelEn: 'King of the Hill',
    labelId: 'King of the Hill',
    icon: Crown,
    formatIds: ['koth', 'team_koth'],
  },
  {
    id: 'singles',
    labelEn: 'Singles',
    labelId: 'Tunggal (1v1)',
    icon: User,
    formatIds: ['single_americano', 'single_mexicano'],
  },
  {
    id: 'special',
    labelEn: 'Special',
    labelId: 'Spesial',
    icon: Sparkles,
    formatIds: ['play_with_guest', 'beat_the_team_guest'],
  },
  {
    id: 'club',
    labelEn: 'Club',
    labelId: 'Klub',
    icon: Shield,
    formatIds: [
      'club_team_americano',
      'club_americano',
      'club_mexicano',
      'club_custom',
    ],
  },
  {
    id: 'bracket',
    labelEn: 'Bracket & Groups',
    labelId: 'Bagan & Grup',
    icon: GitBranch,
    formatIds: ['knockout', 'group_stage'],
  },
  {
    id: 'custom',
    labelEn: 'Custom',
    labelId: 'Kustom',
    icon: Sliders,
    formatIds: ['custom'],
  },
];

const BADMINTON_CATEGORIES: CategoryGroup[] = [
  {
    id: 'mabar',
    labelEn: 'Mabar / Social',
    labelId: 'Mabar / Sosial',
    icon: Shuffle,
    formatIds: ['americano', 'mexicano', 'mix_americano'],
  },
  {
    id: 'league',
    labelEn: 'League / Round Robin',
    labelId: 'Liga / Round Robin',
    icon: Trophy,
    formatIds: ['team_americano', 'single_americano', 'koth'],
  },
  {
    id: 'bracket',
    labelEn: 'Tournament / Bracket',
    labelId: 'Turnamen / Bagan',
    icon: GitBranch,
    formatIds: ['knockout', 'group_stage'],
  },
];

const BADMINTON_FORMAT_LABELS: Partial<
  Record<
    TournamentFormatId,
    { nameEn: string; nameId: string; descEn: string; descId: string }
  >
> = {
  americano: {
    nameEn: 'Mabar Rotasi (Rotating Doubles)',
    nameId: 'Mabar Rotasi (Ganda Bergantian)',
    descEn: 'Rotate partners every round. Individual wins & points ranking.',
    descId: 'Ganti pasangan tiap ronde. Peringkat dihitung per individu.',
  },
  mexicano: {
    nameEn: 'Mabar Seimbang (Smart Pairing)',
    nameId: 'Mabar Seimbang (Pairing Cerdas)',
    descEn: 'Dynamic balanced doubles each round based on live standings.',
    descId: 'Pasangan ganda seimbang otomatis tiap ronde sesuai klasemen.',
  },
  mix_americano: {
    nameEn: 'Mixed Doubles Rotation',
    nameId: 'Rotasi Ganda Campuran',
    descEn: 'Mixed pairs (♂♀). Rotate partners and opponents each round.',
    descId: 'Pasangan campuran (♂♀). Bergantian rekan dan lawan tiap ronde.',
  },
  team_americano: {
    nameEn: 'Doubles Round Robin',
    nameId: 'Round Robin Ganda',
    descEn: 'Fixed doubles pairs. Every pair plays all other pairs.',
    descId: 'Pasangan ganda tetap. Setiap pasangan melawan semua pasangan lain.',
  },
  single_americano: {
    nameEn: 'Singles Round Robin (1v1)',
    nameId: 'Round Robin Tunggal (1v1)',
    descEn: '1v1 singles league. Every player faces everyone once.',
    descId: 'Liga tunggal 1v1. Setiap pemain bertemu semua lawan sekali.',
  },
  koth: {
    nameEn: 'King of the Court',
    nameId: 'King of the Court',
    descEn: 'Winners move up courts, losers move down. Top court scores bonus.',
    descId: 'Pemenang naik lapangan, yang kalah turun. Lapangan atas dapat bonus.',
  },
  knockout: {
    nameEn: 'Knockout',
    nameId: 'Knockout (Sistem Gugur)',
    descEn: 'Elimination bracket. Lose and you are out.',
    descId: 'Bagan sistem gugur. Kalah langsung tersingkir.',
  },
  group_stage: {
    nameEn: 'Group Stage + Knockout',
    nameId: 'Penyisihan Grup + Gugur',
    descEn: 'Round robin inside groups, top pairs advance to knockout.',
    descId: 'Round robin dalam grup, peringkat atas lanjut ke babak gugur.',
  },
};

function getFormatIcon(f: FormatDefinition) {
  if (f.isMix) return Users;
  if (f.isTeam) return Users;
  if (f.isSingle) return User;
  if (f.supportsGuest) return Sparkles;
  if (f.isClub) return Shield;
  if (f.category === 'koth') return Crown;
  if (f.category === 'mexicano') return Trophy;
  if (f.category === 'bracket') return GitBranch;
  if (f.category === 'custom') return Sliders;
  return Shuffle;
}

export default function MatchTypePicker({
  value,
  onChange,
  sport = 'padel',
}: MatchTypePickerProps) {
  const { settings, haptic } = useApp();
  const isId = settings.language === 'id';
  const isBadminton = sport === 'badminton';
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const categories = isBadminton ? BADMINTON_CATEGORIES : MATCH_TYPE_CATEGORIES;
  const formatMap = new Map(FORMAT_DEFINITIONS.map((f) => [f.id, f]));
  const selected = formatMap.get(value) || FORMAT_DEFINITIONS[0];
  const SelectedIcon = getFormatIcon(selected);

  const getDisplayName = (f: FormatDefinition) => {
    if (isBadminton && BADMINTON_FORMAT_LABELS[f.id]) {
      return isId
        ? BADMINTON_FORMAT_LABELS[f.id]!.nameId
        : BADMINTON_FORMAT_LABELS[f.id]!.nameEn;
    }
    return f.name;
  };

  const getDisplayDesc = (f: FormatDefinition) => {
    if (isBadminton && BADMINTON_FORMAT_LABELS[f.id]) {
      return isId
        ? BADMINTON_FORMAT_LABELS[f.id]!.descId
        : BADMINTON_FORMAT_LABELS[f.id]!.descEn;
    }
    return isId ? f.shortDescId : f.shortDesc;
  };

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative mt-1.5">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          haptic();
          setOpen((prev) => !prev);
        }}
        className={`flex w-full items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition ${
          open
            ? 'border-[var(--primary)] bg-[var(--bg-surface)] ring-2 ring-[var(--primary)]/15'
            : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)] hover:border-[var(--primary)]/60'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
            <SelectedIcon className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold text-[var(--text-primary)] truncate">
            {getDisplayName(selected)}
          </span>
        </div>
        <ChevronDown
          strokeWidth={2.5}
          className={`h-4 w-4 shrink-0 text-[var(--primary)] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={isId ? 'Pilih Format Pertandingan' : 'Select Match Type'}
          className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop"
        >
          <div className="max-h-[60dvh] overflow-y-auto divide-y divide-[var(--border-warm)]/60">
            {categories.map((cat) => {
              const CatIcon = cat.icon;
              const items = cat.formatIds
                .map((id) => formatMap.get(id))
                .filter((f): f is FormatDefinition => Boolean(f));
              if (items.length === 0) return null;

              return (
                <div key={cat.id} className="py-2 px-2">
                  <div className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                    <CatIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
                    <span>{isId ? cat.labelId : cat.labelEn}</span>
                  </div>
                  <div className="space-y-1">
                    {items.map((f) => {
                      const ItemIcon = getFormatIcon(f);
                      const isSelected = f.id === value;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            haptic();
                            onChange(f.id);
                            setOpen(false);
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                            isSelected
                              ? 'bg-[var(--primary-soft)] ring-1 ring-[var(--primary)]/30'
                              : 'hover:bg-[var(--bg-surface-soft)] active:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                              isSelected
                                ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <ItemIcon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-sm font-bold ${
                                isSelected ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {getDisplayName(f)}
                            </span>
                            <span className="mt-0.5 block text-xs leading-snug text-[var(--text-secondary)]">
                              {getDisplayDesc(f)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-center border-t border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-1 text-[var(--text-muted)]">
            <ChevronDown className="h-3.5 w-3.5" />
          </div>
        </div>
      )}
    </div>
  );
}
