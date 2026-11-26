import React, { useRef, useState } from 'react';
import { Activity, RotateCcw, ShieldAlert, Wand2 } from 'lucide-react';
import {
  calculateTeamRatings,
  FORMATIONS,
  getSlotEffectiveOverall,
  isPlayerAvailable,
  pickBestTacticsForClub,
  PLAY_STYLES,
} from '../engine/tactics';
import { CareerState, ClubTactics, FormationId, PlayStyleId } from '../types/game';

interface TacticsScreenProps {
  career: CareerState;
  onUpdateTactics: (tactics: ClubTactics) => void;
  onSelectPlayer: (playerId: string) => void;
}

export const TacticsScreen: React.FC<TacticsScreenProps> = ({
  career,
  onUpdateTactics,
  onSelectPlayer,
}) => {
  const club = career.clubs[career.userClubId];
  const tactics = club.tactics;
  const clubPlayers = club.playerIds.map((id) => career.players[id]).filter(Boolean);

  const pitchRef = useRef<HTMLDivElement | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [dragMoved, setDragMoved] = useState(false);
  const [selectedSwapId, setSelectedSwapId] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);

  const ratings = calculateTeamRatings(tactics, career.players);
  const formationDef = FORMATIONS[tactics.formation];

  const outOfPosWarnings = tactics.lineupIds
    .slice(0, 11)
    .map((pid, idx) => {
      const player = career.players[pid];
      const slot = formationDef.slots[idx];
      if (!player || !slot) return null;
      const eff = getSlotEffectiveOverall(player, slot, tactics.customSlots[idx]);
      if (eff.fitLevel !== 'OUT_OF_POS' && eff.fitLevel !== 'SEVERE') return null;
      return {
        player,
        eff,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const handleFormationChange = (formation: FormationId) => {
    const newSlots = FORMATIONS[formation].slots.map((s) => ({ ...s.coord }));
    onUpdateTactics({
      ...tactics,
      formation,
      customSlots: newSlots,
    });
    setWarningMsg(null);
  };

  const handlePlayStyleChange = (playStyle: PlayStyleId) => {
    onUpdateTactics({ ...tactics, playStyle });
  };

  const handleAutoPick = () => {
    const best = pickBestTacticsForClub(clubPlayers, tactics.formation, tactics.playStyle);
    onUpdateTactics(best);
    setSelectedSwapId(null);
    setWarningMsg('Mevcut formasyon için en uygun ilk 11 otomatik seçildi.');
  };

  const handleResetCoords = () => {
    onUpdateTactics({
      ...tactics,
      customSlots: formationDef.slots.map((s) => ({ ...s.coord })),
    });
  };

  const swapPlayers = (idA: string, idB: string) => {
    if (idA === idB) {
      setSelectedSwapId(null);
      return;
    }
    const pA = career.players[idA];
    const pB = career.players[idB];
    if (!pA || !pB) return;

    const lineup = [...tactics.lineupIds];
    const bench = [...tactics.benchIds];

    const idxLA = lineup.indexOf(idA);
    const idxLB = lineup.indexOf(idB);
    const idxBA = bench.indexOf(idA);
    const idxBB = bench.indexOf(idB);

    // Prevent putting injured/suspended into lineup or bench
    if ((idxLA === -1 && idxBA === -1 && !isPlayerAvailable(pA)) || (idxLB === -1 && idxBB === -1 && !isPlayerAvailable(pB))) {
      setWarningMsg('Sakat veya cezalı futbolcular maç kadrosuna alınamaz.');
      setSelectedSwapId(null);
      return;
    }
    if ((idxLA !== -1 && !isPlayerAvailable(pB)) || (idxLB !== -1 && !isPlayerAvailable(pA))) {
      setWarningMsg('Sakat veya cezalı futbolcular ilk 11 kadrosuna alınamaz.');
      setSelectedSwapId(null);
      return;
    }

    if (idxLA !== -1 && idxLB !== -1) {
      [lineup[idxLA], lineup[idxLB]] = [lineup[idxLB], lineup[idxLA]];
    } else if (idxLA !== -1 && idxBB !== -1) {
      lineup[idxLA] = idB;
      bench[idxBB] = idA;
    } else if (idxLB !== -1 && idxBA !== -1) {
      lineup[idxLB] = idA;
      bench[idxBA] = idB;
    } else if (idxLA !== -1) {
      lineup[idxLA] = idB;
    } else if (idxLB !== -1) {
      lineup[idxLB] = idA;
    } else if (idxBA !== -1 && idxBB !== -1) {
      [bench[idxBA], bench[idxBB]] = [bench[idxBB], bench[idxBA]];
    } else if (idxBA !== -1) {
      bench[idxBA] = idB;
    } else if (idxBB !== -1) {
      bench[idxBB] = idA;
    }

    onUpdateTactics({ ...tactics, lineupIds: lineup, benchIds: bench });
    setSelectedSwapId(null);
    setWarningMsg(null);
  };

  // Drag-and-drop handlers on pitch
  const handlePointerDown = (idx: number, e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDraggingIdx(idx);
    setDragMoved(false);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggingIdx === null || !pitchRef.current) return;
    const rect = pitchRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(10, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));

    setDragMoved(true);
    const nextSlots = [...tactics.customSlots];
    nextSlots[draggingIdx] = { x: Math.round(x), y: Math.round(y) };
    onUpdateTactics({ ...tactics, customSlots: nextSlots });
  };

  const handlePointerUp = () => {
    if (draggingIdx === null) return;
    if (dragMoved) {
      // Check if dropped close to another starter -> swap them and snap slots!
      const draggedCoord = tactics.customSlots[draggingIdx];
      let swapTargetIdx = -1;
      for (let i = 0; i < tactics.customSlots.length; i++) {
        if (i === draggingIdx) continue;
        const dx = tactics.customSlots[i].x - draggedCoord.x;
        const dy = tactics.customSlots[i].y - draggedCoord.y;
        if (Math.hypot(dx, dy) < 7.5) {
          swapTargetIdx = i;
          break;
        }
      }
      if (swapTargetIdx !== -1) {
        const nextLineup = [...tactics.lineupIds];
        [nextLineup[draggingIdx], nextLineup[swapTargetIdx]] = [
          nextLineup[swapTargetIdx],
          nextLineup[draggingIdx],
        ];
        // Restore slot coordinate of draggedIdx to formation default or swap target
        const nextSlots = [...tactics.customSlots];
        nextSlots[draggingIdx] = { ...formationDef.slots[draggingIdx].coord };
        onUpdateTactics({ ...tactics, lineupIds: nextLineup, customSlots: nextSlots });
      }
    } else {
      // Tap without drag -> select for tap-to-swap
      const pid = tactics.lineupIds[draggingIdx];
      if (selectedSwapId) swapPlayers(selectedSwapId, pid);
      else setSelectedSwapId(pid);
    }
    setDraggingIdx(null);
    setDragMoved(false);
  };

  const lineupSet = new Set(tactics.lineupIds);
  const benchSet = new Set(tactics.benchIds);
  const reserves = clubPlayers.filter((p) => !lineupSet.has(p.id) && !benchSet.has(p.id));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Taktikler ve Diziliş</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Oyuncuları sahada sürükleyerek pozisyonlarını ayarla veya üstüne dokunarak yedeklerle değiştir.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetCoords}
            className="h-10 px-3 rounded-xl bg-[#0C172D] border border-slate-800 text-xs font-medium text-slate-300 flex items-center gap-1.5 hover:border-slate-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Pozisyonları Sıfırla</span>
          </button>
          <button
            onClick={handleAutoPick}
            className="h-10 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Otomatik 11</span>
          </button>
        </div>
      </div>

      {warningMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
          <span>{warningMsg}</span>
          <button onClick={() => setWarningMsg(null)} className="text-slate-400 hover:text-white ml-2">
            Kapat
          </button>
        </div>
      )}

      {/* Team Ratings Bar */}
      <div className="grid grid-cols-4 gap-2.5">
        {[
          { label: 'Genel', value: ratings.overall, accent: 'text-emerald-400' },
          { label: 'Hücum', value: ratings.attack, accent: 'text-white' },
          { label: 'Orta Saha', value: ratings.midfield, accent: 'text-white' },
          { label: 'Savunma', value: ratings.defense, accent: 'text-white' },
        ].map((r) => (
          <div key={r.label} className="p-3 rounded-xl bg-[#0C172D] border border-slate-800/80 text-center">
            <div className="text-[11px] text-slate-400">{r.label}</div>
            <div className={`font-mono font-bold text-lg tabular-nums ${r.accent}`}>{r.value}</div>
          </div>
        ))}
      </div>

      {outOfPosWarnings.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-amber-300">
              Mevki Dışı Yerleşim Uyarısı ({outOfPosWarnings.length} oyuncu yetenek kaybı yaşıyor)
            </div>
            <div className="text-[11px] text-amber-100/90 leading-relaxed">
              {outOfPosWarnings
                .map(
                  ({ player, eff }) =>
                    `${player.lastName} (${player.position} → ${eff.assignedLabel}: ${player.overall} → ${eff.effectiveOverall})`
                )
                .join(' · ')}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Drag-and-Drop Tactical Pitch */}
        <div className="lg:col-span-7">
          <div
            ref={pitchRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative w-full aspect-[3/4] sm:aspect-[4/4.4] rounded-2xl overflow-hidden border border-emerald-500/30 select-none touch-none shadow-xl"
          >
            <img
              src="/src/assets/images/pitch_turf_texture_1795716741963.jpg"
              alt="Taktik saha zemini"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover brightness-90"
            />

            {/* Crisp SVG Pitch Lines */}
            <svg viewBox="0 0 100 130" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
              <rect x="4" y="4" width="92" height="122" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
              <line x1="4" y1="65" x2="96" y2="65" stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
              <circle cx="50" cy="65" r="11" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
              <circle cx="50" cy="65" r="0.8" fill="rgba(255,255,255,0.65)" />
              {/* Top penalty area */}
              <rect x="24" y="4" width="52" height="19" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
              <rect x="37" y="4" width="26" height="7" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
              {/* Bottom penalty area */}
              <rect x="24" y="107" width="52" height="19" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
              <rect x="37" y="119" width="26" height="7" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.6" />
            </svg>

            {/* 11 Draggable Player Tokens */}
            {tactics.lineupIds.map((pid, idx) => {
              const player = career.players[pid];
              const slot = formationDef.slots[idx];
              const coord = tactics.customSlots[idx] || slot?.coord || { x: 50, y: 50 };
              if (!player || !slot) return null;
              const isSelected = selectedSwapId === pid;
              const eff = getSlotEffectiveOverall(player, slot, tactics.customSlots[idx]);
              const borderColor = isSelected
                ? '#34D399'
                : eff.fitLevel === 'SEVERE'
                  ? '#F43F5E'
                  : eff.fitLevel === 'OUT_OF_POS'
                    ? '#F59E0B'
                    : eff.fitLevel === 'SECONDARY'
                      ? '#FBBF24'
                      : '#FFFFFF';

              return (
                <div
                  key={`${pid}_${idx}`}
                  onPointerDown={(e) => handlePointerDown(idx, e)}
                  style={{ left: `${coord.x}%`, top: `${coord.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing flex flex-col items-center touch-none transition-transform ${
                    draggingIdx === idx ? 'scale-110 z-20' : 'z-10'
                  }`}
                >
                  <div className="relative">
                    <div
                      style={{
                        backgroundColor: idx === 0 ? '#F59E0B' : club.colors.primary,
                        borderColor,
                      }}
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 flex items-center justify-center shadow-lg ${
                        isSelected ? 'ring-4 ring-emerald-400/50' : ''
                      }`}
                    >
                      <span
                        className={`font-mono font-bold text-xs drop-shadow ${
                          eff.fitLevel === 'SEVERE'
                            ? 'text-rose-200'
                            : eff.fitLevel === 'OUT_OF_POS'
                              ? 'text-amber-200'
                              : 'text-white'
                        }`}
                      >
                        {eff.effectiveOverall}
                      </span>
                    </div>
                    {eff.penalty > 0 && (
                      <span
                        className={`absolute -top-1.5 -right-2 px-1 py-0.2 rounded font-mono font-bold text-[9px] leading-tight shadow border ${
                          eff.fitLevel === 'SEVERE'
                            ? 'bg-rose-600 text-white border-rose-300/70'
                            : 'bg-amber-500 text-slate-950 border-amber-200/70'
                        }`}
                      >
                        -{eff.penalty}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 px-1.5 py-0.5 rounded bg-[#070E1C]/90 border border-slate-700/80 text-[10px] font-semibold text-white whitespace-nowrap max-w-[96px] truncate">
                    {eff.assignedLabel} · {player.lastName}
                  </div>
                  {eff.penalty > 0 && (
                    <div className="mt-0.5 px-1 rounded bg-[#070E1C]/85 text-[9px] font-mono text-amber-300 whitespace-nowrap">
                      Orj: {player.position} ({player.overall})
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Formation, Play Style & Bench Controls */}
        <div className="lg:col-span-5 space-y-4">
          {/* Formations */}
          <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">Diziliş Seçimi</div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
                <button
                  key={fid}
                  onClick={() => handleFormationChange(fid)}
                  className={`h-10 rounded-xl font-mono font-bold text-xs transition-colors ${
                    tactics.formation === fid
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#070E1C] text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {fid}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-slate-400">{formationDef.description}</div>
          </div>

          {/* Play Styles */}
          <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">Oyun Stili</div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PLAY_STYLES) as PlayStyleId[]).map((sid) => {
                const st = PLAY_STYLES[sid];
                const active = tactics.playStyle === sid;
                return (
                  <button
                    key={sid}
                    onClick={() => handlePlayStyleChange(sid)}
                    className={`p-2.5 rounded-xl text-left transition-colors border ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-[#070E1C] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-semibold text-xs">{st.name}</div>
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-slate-400">{PLAY_STYLES[tactics.playStyle].shortDesc}</div>
          </div>

          {/* Bench & Reserves for Tap-to-Swap */}
          <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-300">Yedekler & Kadro Dışı</div>
              {selectedSwapId && (
                <span className="text-[11px] text-emerald-400">
                  Değişim için bir oyuncu seç ({career.players[selectedSwapId]?.lastName})
                </span>
              )}
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {[...tactics.benchIds.map((id) => ({ id, isBench: true })), ...reserves.map((p) => ({ id: p.id, isBench: false }))].map(
                ({ id, isBench }) => {
                  const p = career.players[id];
                  if (!p) return null;
                  const avail = isPlayerAvailable(p);
                  const isSelected = selectedSwapId === id;

                  return (
                    <div
                      key={id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-xl border text-xs ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-500/50'
                          : 'bg-[#070E1C] border-slate-800/70'
                      }`}
                    >
                      <button
                        onClick={() => {
                          if (selectedSwapId) swapPlayers(selectedSwapId, id);
                          else setSelectedSwapId(id);
                        }}
                        className="flex-1 text-left flex items-center gap-2 min-w-0 py-0.5"
                      >
                        <span className="font-mono font-bold text-emerald-400 w-8 shrink-0">{p.position}</span>
                        <span className="text-white font-medium truncate">
                          {p.firstName} {p.lastName}
                        </span>
                        {!avail && (
                          <span className="text-rose-400 flex items-center gap-0.5 shrink-0">
                            {p.injury ? <Activity className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                          </span>
                        )}
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-slate-500">{isBench ? 'Yedek' : 'Rezerv'}</span>
                        <button
                          onClick={() => onSelectPlayer(p.id)}
                          className="px-2 py-1 rounded bg-slate-800 text-slate-300 font-mono font-bold tabular-nums hover:text-white"
                        >
                          {p.overall}
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
