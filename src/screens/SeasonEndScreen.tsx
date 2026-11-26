import React from 'react';
import { Award, ChevronRight, Globe, Trophy } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { CareerState } from '../types/game';
import { formatEuroFull } from '../utils/storage';

interface SeasonEndScreenProps {
  career: CareerState;
  onStartNextSeason: () => void;
}

export const SeasonEndScreen: React.FC<SeasonEndScreenProps> = ({ career, onStartNextSeason }) => {
  const summary = career.seasonEndSummary;
  const userClub = career.clubs[career.userClubId];
  const userLeague = career.leagues[userClub.leagueId];
  if (!summary) return null;

  const leagueChampion = career.clubs[summary.userLeagueChampionId];
  const cupNameMap = {
    UCL: 'UEFA Şampiyonlar Ligi',
    UEL: 'UEFA Avrupa Ligi',
    UECL: 'UEFA Konferans Ligi',
  };

  return (
    <div className="min-h-screen bg-[#070E1C] text-slate-100 p-4 sm:p-6 max-w-4xl mx-auto space-y-5">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2442] to-[#081226] border border-emerald-500/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <ClubCrest colors={userClub.colors} shortName={userClub.shortName} size={64} />
          <div>
            <div className="text-xs font-semibold text-emerald-400">
              {summary.season}-{String(summary.season + 1).slice(2)} Sezonu Tamamlandı
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {userLeague.name} · {summary.userLeaguePosition}. Sıra
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              {summary.qualifiedCup
                ? `Gelecek sezon ${cupNameMap[summary.qualifiedCup]} bileti kazanıldı!`
                : 'Gelecek sezon tüm odak yerel lig mücadelesinde olacak.'}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#070E1C]/80 border border-slate-800 text-right shrink-0">
          <div className="text-[11px] text-slate-400">Sezon Sonu Ödülü</div>
          <div className="font-mono font-bold text-lg text-emerald-400 tabular-nums">
            +{formatEuroFull(summary.prizeMoneyEarned)}
          </div>
        </div>
      </div>

      {/* Champions & Individual Awards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Trophy className="w-4 h-4" />
            <span>Lig Şampiyonu</span>
          </div>
          {leagueChampion && (
            <div className="flex items-center gap-2.5 pt-1">
              <ClubCrest colors={leagueChampion.colors} shortName={leagueChampion.shortName} size={34} />
              <div className="font-display font-bold text-base text-white">{leagueChampion.name}</div>
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <Award className="w-4 h-4" />
            <span>Gol Kralı</span>
          </div>
          {summary.topScorer ? (
            <>
              <div className="font-display font-bold text-base text-white">{summary.topScorer.name}</div>
              <div className="text-xs text-slate-400">
                {summary.topScorer.clubName} ·{' '}
                <span className="font-mono font-bold text-emerald-400">{summary.topScorer.goals} Gol</span>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">-</div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
            <Award className="w-4 h-4" />
            <span>Yılın Futbolcusu</span>
          </div>
          {summary.bestPlayer ? (
            <>
              <div className="font-display font-bold text-base text-white">{summary.bestPlayer.name}</div>
              <div className="text-xs text-slate-400">
                {summary.bestPlayer.clubName} ·{' '}
                <span className="font-mono font-bold text-sky-400">{summary.bestPlayer.rating} Ort.</span>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">-</div>
          )}
        </div>
      </div>

      {/* European Cup Champions */}
      <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-3">
        <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
          <Globe className="w-4 h-4 text-emerald-400" />
          <span>Avrupa Kupaları Şampiyonları</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {[
            { label: 'UEFA Şampiyonlar Ligi', id: summary.uclChampionId },
            { label: 'UEFA Avrupa Ligi', id: summary.uelChampionId },
            { label: 'UEFA Konferans Ligi', id: summary.ueclChampionId },
          ].map((c) => {
            const champ = c.id ? career.clubs[c.id] : null;
            return (
              <div key={c.label} className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/70">
                <div className="text-[11px] text-slate-400">{c.label}</div>
                <div className="mt-1 font-display font-bold text-sm text-white">
                  {champ ? champ.name : 'Belirleniyor'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Promotion & Relegation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-2.5">
          <div className="font-display font-bold text-sm text-emerald-400">Üst Lige Yükselen Kulüpler</div>
          <div className="space-y-1.5 text-xs">
            {summary.promotedClubs.map((p) => (
              <div key={p.leagueName} className="text-slate-300">
                <span className="text-slate-500">{p.leagueName}:</span> {p.clubNames.join(', ')}
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-2.5">
          <div className="font-display font-bold text-sm text-rose-400">Küme Düşen Kulüpler</div>
          <div className="space-y-1.5 text-xs">
            {summary.relegatedClubs.map((r) => (
              <div key={r.leagueName} className="text-slate-300">
                <span className="text-slate-500">{r.leagueName}:</span> {r.clubNames.join(', ')}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Next Season Action */}
      <button
        onClick={onStartNextSeason}
        className="w-full h-14 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition-colors"
      >
        <span>Yeni Sezona Geç ({career.season + 1}-{String(career.season + 2).slice(2)})</span>
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
};
