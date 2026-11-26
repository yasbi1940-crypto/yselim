import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Search } from 'lucide-react';
import { EUROPEAN_LEAGUES_DATA, LeagueSeed } from '../data/leaguesAndClubs';

interface LeagueSelectScreenProps {
  onBack: () => void;
  onSelectLeague: (league: LeagueSeed) => void;
}

export const LeagueSelectScreen: React.FC<LeagueSelectScreenProps> = ({ onBack, onSelectLeague }) => {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<number | 'ALL'>('ALL');

  const filtered = EUROPEAN_LEAGUES_DATA.filter((l) => {
    const matchQ =
      l.country.toLowerCase().includes(query.toLowerCase()) ||
      l.name.toLowerCase().includes(query.toLowerCase());
    const matchTier = tierFilter === 'ALL' || l.tier === tierFilter;
    return matchQ && matchTier;
  });

  return (
    <div className="min-h-screen bg-[#070E1C] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-20 h-14 bg-[#0B1528]/95 backdrop-blur-md border-b border-slate-800/80 px-4 flex items-center justify-between">
        <button
          onClick={onBack}
          className="h-10 px-3 rounded-xl hover:bg-slate-800/70 text-slate-300 flex items-center gap-2 text-sm font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Geri</span>
        </button>
        <div className="font-display font-bold text-sm text-white">Ülke ve Lig Seçimi · Adım 2/3</div>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">20 Avrupa Ligi</h1>
            <p className="text-xs text-slate-400 mt-0.5">Her ligde 16 kulüp, 30 haftalık sezon ve Avrupa kupası kotası</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ülke veya lig ara..."
                className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#0C172D] border border-slate-800 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Tier Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'ALL' as const, label: 'Tümü (20)' },
            { id: 1, label: '5 Büyük Lig' },
            { id: 2, label: 'Güçlü Ligler' },
            { id: 3, label: 'Orta & Gelişen' },
          ].map((t) => (
            <button
              key={String(t.id)}
              onClick={() => setTierFilter(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[40px] ${
                tierFilter === t.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#0C172D] text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Leagues Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((league) => (
            <button
              key={league.id}
              onClick={() => onSelectLeague(league)}
              className="p-4 rounded-2xl bg-[#0C172D] hover:bg-[#11203D] border border-slate-800/80 hover:border-emerald-500/40 text-left transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#070E1C] border border-slate-800 flex items-center justify-center text-2xl shrink-0">
                  {league.flag}
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white truncate">{league.country}</div>
                  <div className="text-xs text-emerald-400 font-medium truncate">{league.name}</div>
                  <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    16 Kulüp · İtibar {league.reputation} · {league.uclSpots} ŞL
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-500 shrink-0" />
            </button>
          ))}
        </div>
      </main>
    </div>
  );
};
