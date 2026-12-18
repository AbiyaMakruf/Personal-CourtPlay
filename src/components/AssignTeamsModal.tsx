'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, RotateCcw, Sparkles, Users, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface AssignTeamsModalProps {
  players: string[];
  onBack: () => void;
  onConfirm: (teamNames: string[]) => void;
}

interface TeamSlot {
  id: string;
  members: [number | null, number | null];
  customName: string;
}

function autoTeamName(p1: string, p2: string): string {
  const clean1 = p1.trim();
  const clean2 = p2.trim();
  const first1 = clean1.split(/\s+/)[0] || clean1;
  const first2 = clean2.split(/\s+/)[0] || clean2;
  if (first1.toLowerCase() === first2.toLowerCase()) {
    return `${clean1} & ${clean2}`;
  }
  return `${first1} & ${first2}`;
}

export default function AssignTeamsModal({
  players,
  onBack,
  onConfirm,
}: AssignTeamsModalProps) {
  const { haptic, settings } = useApp();
  const isId = settings.language === 'id';

  const [nameMode, setNameMode] = useState<'auto' | 'custom'>('auto');
  const [teams, setTeams] = useState<TeamSlot[]>(() => {
    const initialCount = Math.max(1, Math.floor(players.length / 2));
    return Array.from({ length: initialCount }, (_, i) => ({
      id: `slot_${i}`,
      members: [null, null],
      customName: '',
    }));
  });

  const assignedSet = useMemo(() => {
    const set = new Set<number>();
    for (const t of teams) {
      if (t.members[0] !== null) set.add(t.members[0]);
      if (t.members[1] !== null) set.add(t.members[1]);
    }
    return set;
  }, [teams]);

  const unassignedIndices = useMemo(() => {
    const list: number[] = [];
    for (let i = 0; i < players.length; i++) {
      if (!assignedSet.has(i)) list.push(i);
    }
    return list;
  }, [players.length, assignedSet]);

  const completeTeams = useMemo(
    () => teams.filter((t) => t.members[0] !== null && t.members[1] !== null),
    [teams]
  );

  const hasHalfFilledTeam = useMemo(
    () =>
      teams.some(
        (t) =>
          (t.members[0] !== null && t.members[1] === null) ||
          (t.members[0] === null && t.members[1] !== null)
      ),
    [teams]
  );

  const canImport = completeTeams.length > 0 && !hasHalfFilledTeam;

  const assignPlayerToTeam = (teamId: string, playerIdx: number) => {
    haptic();
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        if (t.members[0] === null) {
          return { ...t, members: [playerIdx, t.members[1]] };
        }
        if (t.members[1] === null) {
          return { ...t, members: [t.members[0], playerIdx] };
        }
        return t;
      })
    );
  };

  const removeMemberFromTeam = (teamId: string, slotPos: 0 | 1) => {
    haptic();
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        const nextMembers: [number | null, number | null] = [...t.members] as [
          number | null,
          number | null,
        ];
        nextMembers[slotPos] = null;
        return { ...t, members: nextMembers };
      })
    );
  };

  const handleAutoPair = () => {
    haptic([10, 20]);
    const queue = [...unassignedIndices];
    setTeams((prev) =>
      prev.map((t) => {
        const next: [number | null, number | null] = [...t.members] as [
          number | null,
          number | null,
        ];
        if (next[0] === null && queue.length > 0) next[0] = queue.shift()!;
        if (next[1] === null && queue.length > 0) next[1] = queue.shift()!;
        return { ...t, members: next };
      })
    );
  };

  const handleReset = () => {
    haptic();
    setTeams((prev) => prev.map((t) => ({ ...t, members: [null, null] })));
  };

  const handleAddTeamSlot = () => {
    haptic();
    setTeams((prev) => [
      ...prev,
      { id: `slot_${prev.length}_${Date.now()}`, members: [null, null], customName: '' },
    ]);
  };

  const handleConfirm = () => {
    if (!canImport) return;
    haptic([12, 24]);
    const finalNames = completeTeams.map((t) => {
      const p1 = players[t.members[0]!] || '';
      const p2 = players[t.members[1]!] || '';
      if (nameMode === 'custom' && t.customName.trim()) {
        return t.customName.trim();
      }
      return autoTeamName(p1, p2);
    });
    onConfirm(finalNames);
  };

  const allSlotsFull = teams.every((t) => t.members[0] !== null && t.members[1] !== null);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div className="flex w-full max-w-md max-h-[90dvh] flex-col rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-warm)] px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <Users className="h-4 w-4" />
            </span>
            <h3 className="font-display text-lg font-extrabold text-[var(--primary)] truncate">
              {isId ? 'Pasangkan Tim' : 'Assign Teams'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onBack}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="border-b border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-5 py-3 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              {isId ? 'Nama tim' : 'Team name'}
            </span>
            <div className="grid grid-cols-2 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  haptic();
                  setNameMode('auto');
                }}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  nameMode === 'auto'
                    ? 'bg-[var(--primary)] text-[#F7F2E7]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Auto (A &amp; B)
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  setNameMode('custom');
                }}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  nameMode === 'custom'
                    ? 'bg-[var(--primary)] text-[#F7F2E7]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {isId ? 'Kustom' : 'Custom'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-[var(--text-primary)]">
                {teams.length} {isId ? 'tim' : 'teams'} · 2v2
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                  unassignedIndices.length > 0
                    ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                    : 'bg-[var(--success-soft)] text-[var(--success)]'
                }`}
              >
                {unassignedIndices.length} {isId ? 'belum dipasang' : 'unassigned'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {unassignedIndices.length > 0 && (
                <button
                  type="button"
                  onClick={handleAutoPair}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--gold-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)] active:scale-95 transition"
                >
                  <Sparkles className="h-3 w-3 text-[var(--gold)]" />
                  {isId ? 'Pasangkan Otomatis' : 'Auto Pair'}
                </button>
              )}
              {assignedSet.size > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-bold text-[var(--text-secondary)] active:scale-95 transition"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Team Cards */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {teams.map((team, idx) => {
            const p0 = team.members[0] !== null ? players[team.members[0]] : null;
            const p1 = team.members[1] !== null ? players[team.members[1]] : null;
            const count = (p0 !== null ? 1 : 0) + (p1 !== null ? 1 : 0);
            const autoPreview =
              p0 && p1 ? autoTeamName(p0, p1) : p0 ? `${p0.split(/\s+/)[0]} & …` : '—';

            return (
              <div
                key={team.id}
                className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
                  count === 2
                    ? 'border-[var(--gold)] bg-[var(--bg-surface)]'
                    : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-xs font-extrabold text-[var(--text-muted)] shrink-0">
                      {idx + 1}.
                    </span>
                    {nameMode === 'custom' ? (
                      <input
                        type="text"
                        value={team.customName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTeams((prev) =>
                            prev.map((item) =>
                              item.id === team.id ? { ...item, customName: val } : item
                            )
                          );
                        }}
                        placeholder={
                          p0 && p1
                            ? autoTeamName(p0, p1)
                            : isId
                            ? `Nama Tim ${idx + 1}`
                            : `Team ${idx + 1} Name`
                        }
                        className="w-full min-w-0 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-base font-bold outline-none focus:border-[var(--primary)]"
                      />
                    ) : (
                      <span className="text-sm font-extrabold text-[var(--primary)] truncate">
                        {autoPreview}
                      </span>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      count === 2
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {count}/2
                  </span>
                </div>

                {/* 2 Member Slots */}
                <div className="grid grid-cols-2 gap-2">
                  {([0, 1] as const).map((slotPos) => {
                    const memberIdx = team.members[slotPos];
                    const memberName = memberIdx !== null ? players[memberIdx] : null;
                    if (memberName !== null) {
                      return (
                        <div
                          key={slotPos}
                          className="flex items-center justify-between gap-1.5 rounded-xl bg-[var(--primary)] px-2.5 py-2 text-xs font-bold text-[#F7F2E7]"
                        >
                          <span className="truncate">{memberName}</span>
                          <button
                            type="button"
                            onClick={() => removeMemberFromTeam(team.id, slotPos)}
                            aria-label={`${isId ? 'Lepas' : 'Remove'} ${memberName}`}
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/20 hover:bg-white/30"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={slotPos}
                        className="flex items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--text-muted)]"
                      >
                        + {isId ? 'pemain' : 'player'}
                      </div>
                    );
                  })}
                </div>

                {/* Tap to add chips */}
                {count < 2 && unassignedIndices.length > 0 && (
                  <div className="space-y-1.5 pt-0.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {isId ? 'Ketuk untuk tambah:' : 'Tap to add:'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {unassignedIndices.map((pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => assignPlayerToTeam(team.id, pIdx)}
                          className="rounded-lg border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft)] active:scale-95 transition"
                        >
                          {players[pIdx]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {allSlotsFull && unassignedIndices.length >= 2 && (
            <button
              type="button"
              onClick={handleAddTeamSlot}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--border-strong)] py-2.5 text-xs font-bold text-[var(--primary)] hover:bg-[var(--bg-surface-soft)] transition"
            >
              <Plus className="h-3.5 w-3.5" />
              {isId ? 'Tambah Slot Tim' : 'Add Team Slot'}
            </button>
          )}

          {/* Unassigned Summary Box */}
          {unassignedIndices.length > 0 && (
            <div className="rounded-2xl border border-dashed border-[var(--warning)]/50 bg-[var(--warning-soft)] p-3 space-y-1.5">
              <p className="text-xs font-extrabold text-[var(--warning)]">
                {isId
                  ? `Belum Dipasang (${unassignedIndices.length})`
                  : `Unassigned (${unassignedIndices.length})`}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {unassignedIndices.map((pIdx) => (
                  <span
                    key={pIdx}
                    className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-warm)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {players[pIdx]}
                  </span>
                ))}
              </div>
              {players.length % 2 === 1 && unassignedIndices.length === 1 && (
                <p className="text-[11px] text-[var(--text-primary)]">
                  {isId
                    ? 'Jumlah pemain ganjil — 1 pemain sisa ini tidak akan masuk ke tim.'
                    : 'Odd number of players — this 1 remaining player will not be imported.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--border-warm)] bg-[var(--bg-surface)] px-5 py-3.5 space-y-2.5 shrink-0">
          {(hasHalfFilledTeam || completeTeams.length === 0) && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] px-3 py-2 text-[11px] font-semibold text-[var(--text-primary)]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
              <span>
                {hasHalfFilledTeam
                  ? isId
                    ? 'Lengkapi atau kosongkan tim yang baru terisi 1 pemain.'
                    : 'Complete or clear any team that only has 1 player.'
                  : isId
                  ? 'Pasangkan minimal 1 tim (2 pemain) untuk melanjutkan.'
                  : 'Assign at least 1 complete team (2 players) to continue.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-[var(--border-warm)] py-3 text-xs font-bold text-[var(--text-primary)]"
            >
              {isId ? 'Kembali' : 'Back'}
            </button>
            <button
              type="button"
              disabled={!canImport}
              onClick={handleConfirm}
              className="rounded-xl bg-[var(--primary)] py-3 text-xs font-extrabold text-[#F7F2E7] disabled:opacity-45 active:scale-[0.99] transition"
            >
              {isId
                ? `Impor Tim (${completeTeams.length})`
                : `Import Teams (${completeTeams.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
