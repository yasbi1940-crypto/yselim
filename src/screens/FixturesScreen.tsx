import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { CareerState } from '../types/game';

interface FixturesScreenProps {
  career: CareerState;
}

export const FixturesScreen: React.FC<FixturesScreenProps> = ({ career }) => {
  const userClub = career.clubs[career.userClubId];
  const [tab, setTab] = useState<'CLUB' | 'LEAGUE'>('CLUB');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(userClub.leagueId);
  const [selectedRound, setSelectedRound] = useState<number>(Math.min(30, career.currentWeek));

  const clubLeagueFixtures = (career.leagueFixtures[userClub.leagueId] || []).filter(
    (f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id
  );

  const leagueRoundFixtures = (career.leagueFixtures[selectedLeagueId] || []).filter(
    (f) => f.round === selectedRound
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Fikstür ve Maç Takvimi</h1>
          <p className="text-xs text-slate-400 mt-0.5">30 haftalık lig sezonu maç programı ve sonuçları</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setTab('CLUB')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px] ${
              tab === 'CLUB' ? 'bg-emerald-500 text-slate-950' : 'bg-[#0C172D] text-slate-300 border border-slate-800'
            }`}
          >
            Kulüp Fikstürü
          </button>
          <button
            onClick={() => setTab('LEAGUE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px] ${
              tab === 'LEAGUE' ? 'bg-emerald-500 text-slate-950' : 'bg-[#0C172D] text-slate-300 border border-slate-800'
            }`}
          >
            Haftalık Lig Maçları
          </button>
        </div>
      </div>

      {tab === 'CLUB' && (
        <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70">
          {clubLeagueFixtures.map((fx) => {
            const h = career.clubs[fx.homeClubId];
            const a = career.clubs[fx.awayClubId];
            if (!h || !a) return null;
            const isCurrent = fx.round === career.currentWeek && !fx.played;

            return (
              <div
                key={fx.id}
                className={`p-3.5 flex items-center justify-between gap-2 text-xs ${
                  isCurrent ? 'bg-emerald-500/10' : ''
                }`}
              >
                <span className="font-mono text-slate-400 w-16 shrink-0 tabular-nums">{fx.round}. Hafta</span>

                <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
                  <span className={`truncate ${h.id === userClub.id ? 'font-bold text-emerald-300' : 'text-white'}`}>
                    {h.name}
                  </span>
                  <ClubCrest colors={h.colors} shortName={h.shortName} size={22} />
                </div>

                <div className="w-16 text-center font-mono font-bold text-sm tabular-nums shrink-0">
                  {fx.played ? (
                    <span className="text-white">
                      {fx.homeGoals} - {fx.awayGoals}
                    </span>
                  ) : (
                    <span className="text-slate-500">-</span>
                  )}
                </div>

                <div className="flex-1 flex items-center gap-2 min-w-0">
                  <ClubCrest colors={a.colors} shortName={a.shortName} size={22} />
                  <span className={`truncate ${a.id === userClub.id ? 'font-bold text-emerald-300' : 'text-white'}`}>
                    {a.name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'LEAGUE' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#0C172D] border border-slate-800/80">
            <select
              value={selectedLeagueId}
              onChange={(e) => setSelectedLeagueId(e.target.value)}
              className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white"
            >
              {Object.values(career.leagues).map((lg) => (
                <option key={lg.id} value={lg.id}>
                  {lg.flag} {lg.country} — {lg.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedRound((r) => Math.max(1, r - 1))}
                className="w-9 h-9 rounded-lg bg-[#070E1C] border border-slate-800 flex items-center justify-center text-slate-300"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono font-bold text-xs text-white w-20 text-center tabular-nums">
                {selectedRound}. Hafta
              </span>
              <button
                onClick={() => setSelectedRound((r) => Math.min(30, r + 1))}
                className="w-9 h-9 rounded-lg bg-[#070E1C] border border-slate-800 flex items-center justify-center text-slate-300"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70">
            {leagueRoundFixtures.map((fx) => {
              const h = career.clubs[fx.homeClubId];
              const a = career.clubs[fx.awayClubId];
              if (!h || !a) return null;
              return (
                <div key={fx.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
                    <span className="truncate text-white">{h.name}</span>
                    <ClubCrest colors={h.colors} shortName={h.shortName} size={22} />
                  </div>
                  <div className="w-16 text-center font-mono font-bold text-sm tabular-nums shrink-0">
                    {fx.played ? `${fx.homeGoals} - ${fx.awayGoals}` : 'vs'}
                  </div>
                  <div className="flex-1 flex items-center gap-2 min-w-0">
                    <ClubCrest colors={a.colors} shortName={a.shortName} size={22} />
                    <span className="truncate text-white">{a.name}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
