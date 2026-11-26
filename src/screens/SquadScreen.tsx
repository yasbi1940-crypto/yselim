import React, { useMemo, useState } from 'react';
import { Activity, ShieldAlert } from 'lucide-react';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { getPositionGroup, isPlayerAvailable } from '../engine/tactics';
import { CareerState, Player, PositionGroup } from '../types/game';
import { formatEuro } from '../utils/storage';

interface SquadScreenProps {
  career: CareerState;
  onSelectPlayer: (playerId: string) => void;
}

export const SquadScreen: React.FC<SquadScreenProps> = ({ career, onSelectPlayer }) => {
  const club = career.clubs[career.userClubId];
  const [groupFilter, setGroupFilter] = useState<PositionGroup | 'ALL' | 'UNAVAILABLE'>('ALL');
  const [sortBy, setSortBy] = useState<'OVERALL' | 'AGE' | 'VALUE' | 'CONDITION' | 'GOALS'>('OVERALL');

  const players = useMemo(() => {
    const list = club.playerIds.map((id) => career.players[id]).filter(Boolean);
    const filtered = list.filter((p) => {
      if (groupFilter === 'ALL') return true;
      if (groupFilter === 'UNAVAILABLE') return !isPlayerAvailable(p);
      return getPositionGroup(p.position) === groupFilter;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'OVERALL') return b.overall - a.overall;
      if (sortBy === 'AGE') return a.age - b.age;
      if (sortBy === 'VALUE') return b.marketValue - a.marketValue;
      if (sortBy === 'CONDITION') return b.condition - a.condition;
      return b.seasonStats.goals - a.seasonStats.goals;
    });
  }, [club.playerIds, career.players, groupFilter, sortBy]);

  const lineupSet = new Set(club.tactics.lineupIds);
  const benchSet = new Set(club.tactics.benchIds);

  const avgAge = (
    club.playerIds.reduce((s, id) => s + (career.players[id]?.age || 24), 0) / Math.max(1, club.playerIds.length)
  ).toFixed(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Kadro Yönetimi</h1>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {club.playerIds.length} Futbolcu · Yaş Ortalaması: {avgAge} · Detay ve sözleşme için oyuncuya dokun
          </p>
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="h-10 px-3 rounded-xl bg-[#0C172D] border border-slate-800 text-xs text-white"
        >
          <option value="OVERALL">Sırala: Genel Güç</option>
          <option value="AGE">Sırala: Yaş (Gençten)</option>
          <option value="VALUE">Sırala: Piyasa Değeri</option>
          <option value="CONDITION">Sırala: Kondisyon</option>
          <option value="GOALS">Sırala: Gol Sayısı</option>
        </select>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'ALL' as const, label: 'Tümü' },
          { id: 'KL' as const, label: 'Kaleci' },
          { id: 'DEF' as const, label: 'Defans' },
          { id: 'ORT' as const, label: 'Orta Saha' },
          { id: 'FOR' as const, label: 'Forvet' },
          { id: 'UNAVAILABLE' as const, label: 'Sakat / Cezalı' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setGroupFilter(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
              groupFilter === tab.id
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#0C172D] text-slate-300 border border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Player List */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
        {players.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">Bu filtreye uygun futbolcu bulunamadı.</div>
        ) : (
          players.map((p: Player) => {
            const roleBadge = lineupSet.has(p.id) ? 'İlk 11' : benchSet.has(p.id) ? 'Yedek' : 'Kadro';
            return (
              <button
                key={p.id}
                onClick={() => onSelectPlayer(p.id)}
                className="w-full p-3.5 hover:bg-[#11203D]/70 flex items-center justify-between gap-3 text-left transition-colors min-h-[64px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar playerId={p.id} shirtNumber={p.shirtNumber} colors={club.colors} size={44} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-white truncate">
                        {p.firstName} {p.lastName}
                      </span>
                      {p.injury && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-rose-400 font-medium shrink-0">
                          <Activity className="w-3.5 h-3.5" />
                          {p.injury.weeksRemaining}H
                        </span>
                      )}
                      {p.suspensionMatches > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-medium shrink-0">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Cezalı
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5 tabular-nums">
                      <span className="font-semibold text-emerald-400">{p.position}</span>
                      <span>·</span>
                      <span>{p.age} yaş</span>
                      <span>·</span>
                      <span>{roleBadge}</span>
                      <span>·</span>
                      <span>%{p.condition} Knd</span>
                      {p.loanInfo && (
                        <>
                          <span>·</span>
                          <span className="text-sky-400">Kiralık</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono font-bold text-base text-white tabular-nums">
                    {p.overall}
                    <span className="text-xs text-slate-500 font-normal">/{p.potential}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {formatEuro(p.marketValue)}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
