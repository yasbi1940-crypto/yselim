import React, { useState } from 'react';
import { Trophy } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { sortStandingsWithHeadToHead } from '../engine/matchEngine';
import { CareerState, EuropeanCupId } from '../types/game';

interface EuropeanCupsScreenProps {
  career: CareerState;
}

export const EuropeanCupsScreen: React.FC<EuropeanCupsScreenProps> = ({ career }) => {
  const userCupId: EuropeanCupId =
    (['UCL', 'UEL', 'UECL'] as EuropeanCupId[]).find((cid) =>
      career.europeanCups[cid].participantClubIds.includes(career.userClubId)
    ) || 'UCL';

  const [selectedCup, setSelectedCup] = useState<EuropeanCupId>(userCupId);
  const [view, setView] = useState<'STANDINGS' | 'KNOCKOUT' | 'FIXTURES'>('STANDINGS');

  const cup = career.europeanCups[selectedCup];
  const lpFixtures = cup.fixtures.filter((f) => f.round <= 8);
  const koFixtures = cup.fixtures.filter((f) => f.round >= 9);
  const standings = sortStandingsWithHeadToHead(Object.values(cup.standings), lpFixtures);

  const stageLabels: Record<string, string> = {
    LEAGUE_PHASE: 'Lig Aşaması',
    ROUND_OF_16: 'Son 16 Turu',
    QUARTER_FINAL: 'Çeyrek Final',
    SEMI_FINAL: 'Yarı Final',
    FINAL: 'Final',
    COMPLETED: 'Turnuva Tamamlandı',
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/src/assets/images/trophy_european_cup_1795716742602.jpg"
            alt="Avrupa kupası"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-slate-700 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">{cup.name}</h1>
            <div className="text-xs text-emerald-400 mt-0.5">
              Aşama: {stageLabels[cup.stage]} · 36 Takım
              {cup.championClubId && ` · Şampiyon: ${career.clubs[cup.championClubId]?.name}`}
            </div>
          </div>
        </div>
      </div>

      {/* Cup Switcher */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'UCL' as const, label: 'Şampiyonlar Ligi' },
            { id: 'UEL' as const, label: 'Avrupa Ligi' },
            { id: 'UECL' as const, label: 'Konferans Ligi' },
          ]
        ).map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCup(c.id)}
            className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors min-h-[44px] ${
              selectedCup === c.id
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#0C172D] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1.5">
        {[
          { id: 'STANDINGS' as const, label: 'Lig Aşaması (36)' },
          { id: 'KNOCKOUT' as const, label: 'Eleme Turları' },
          { id: 'FIXTURES' as const, label: 'Tüm Maçlar' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px] ${
              view === t.id
                ? 'bg-slate-100 text-slate-950'
                : 'bg-[#0C172D] text-slate-300 border border-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {view === 'STANDINGS' && (
        <div className="space-y-2">
          <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-3 pl-3 pr-2 w-8">#</th>
                  <th className="py-3 px-2">Kulüp</th>
                  <th className="py-3 px-2 text-center">O</th>
                  <th className="py-3 px-2 text-center">G</th>
                  <th className="py-3 px-2 text-center">B</th>
                  <th className="py-3 px-2 text-center">M</th>
                  <th className="py-3 px-2 text-center">AV</th>
                  <th className="py-3 px-3 text-right text-white">P</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {standings.map((st, idx) => {
                  const pos = idx + 1;
                  const club = career.clubs[st.clubId];
                  if (!club) return null;
                  const isUser = club.id === career.userClubId;
                  const gd = st.goalsFor - st.goalsAgainst;

                  return (
                    <tr key={st.clubId} className={isUser ? 'bg-emerald-500/15 font-semibold' : ''}>
                      <td className="py-2.5 pl-3 pr-2 font-mono tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-4 rounded-full ${
                              pos <= 16 ? 'bg-emerald-500' : 'bg-transparent'
                            }`}
                          />
                          <span>{pos}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2 min-w-[140px]">
                          <ClubCrest colors={club.colors} shortName={club.shortName} size={20} />
                          <span className={`truncate ${isUser ? 'text-emerald-300' : 'text-white'}`}>
                            {club.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.played}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.won}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.drawn}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.lost}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">
                        {gd > 0 ? `+${gd}` : gd}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-white tabular-nums">
                        {st.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="text-[11px] text-slate-400 px-2">
            Yeşil hat: İlk 16 takım doğrudan Son 16 Eleme Turuna yükselir.
          </div>
        </div>
      )}

      {view === 'KNOCKOUT' && (
        <div className="space-y-4">
          {koFixtures.length === 0 ? (
            <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-10 text-center space-y-2">
              <Trophy className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">Eleme turları henüz başlamadı</div>
              <div className="text-xs text-slate-500">
                Lig aşaması tamamlandığında ilk 16 takım Son 16 eşleşmelerini oluşturacak (22. Hafta).
              </div>
            </div>
          ) : (
            [12, 11, 10, 9].map((roundNum) => {
              const roundMatches = koFixtures.filter((f) => f.round === roundNum);
              if (roundMatches.length === 0) return null;
              return (
                <div key={roundNum} className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-2.5">
                  <div className="font-display font-bold text-sm text-emerald-400">
                    {roundMatches[0].roundLabel}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {roundMatches.map((fx) => {
                      const h = career.clubs[fx.homeClubId];
                      const a = career.clubs[fx.awayClubId];
                      if (!h || !a) return null;
                      return (
                        <div
                          key={fx.id}
                          className="p-3 rounded-xl bg-[#070E1C] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <ClubCrest colors={h.colors} shortName={h.shortName} size={20} />
                            <span className="truncate text-white">{h.name}</span>
                          </div>
                          <div className="font-mono font-bold text-sm text-emerald-400 shrink-0 tabular-nums px-2">
                            {fx.played ? `${fx.homeGoals}-${fx.awayGoals}` : 'vs'}
                          </div>
                          <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                            <span className="truncate text-white">{a.name}</span>
                            <ClubCrest colors={a.colors} shortName={a.shortName} size={20} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {view === 'FIXTURES' && (
        <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70 max-h-[540px] overflow-y-auto">
          {cup.fixtures.slice(0, 80).map((fx) => {
            const h = career.clubs[fx.homeClubId];
            const a = career.clubs[fx.awayClubId];
            if (!h || !a) return null;
            const isUser = h.id === career.userClubId || a.id === career.userClubId;
            return (
              <div
                key={fx.id}
                className={`p-3 flex items-center justify-between gap-2 text-xs ${
                  isUser ? 'bg-emerald-500/10' : ''
                }`}
              >
                <span className="text-[11px] text-slate-400 w-28 truncate shrink-0">{fx.roundLabel}</span>
                <div className="flex-1 text-right truncate text-white">{h.name}</div>
                <div className="w-14 text-center font-mono font-bold tabular-nums text-emerald-400">
                  {fx.played ? `${fx.homeGoals}-${fx.awayGoals}` : 'vs'}
                </div>
                <div className="flex-1 truncate text-white">{a.name}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
