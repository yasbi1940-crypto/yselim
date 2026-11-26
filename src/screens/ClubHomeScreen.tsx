import React from 'react';
import {
  ArrowLeftRight,
  Calendar,
  ChevronRight,
  Crosshair,
  Globe,
  LayoutGrid,
  Play,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { getUserFixtureForWeek, isTransferWindowOpen } from '../engine/careerEngine';
import { sortStandingsWithHeadToHead } from '../engine/matchEngine';
import { calculateTeamRatings, PLAY_STYLES } from '../engine/tactics';
import { CareerState, MatchFixture, ScreenId } from '../types/game';
import { formatEuro } from '../utils/storage';

interface ClubHomeScreenProps {
  career: CareerState;
  onNavigate: (screen: ScreenId) => void;
  onPlayMatch: (fixture: MatchFixture) => void;
  onAdvanceWeek: () => void;
  onAnalyzeClub: (clubId: string) => void;
}

export const ClubHomeScreen: React.FC<ClubHomeScreenProps> = ({
  career,
  onNavigate,
  onPlayMatch,
  onAdvanceWeek,
  onAnalyzeClub,
}) => {
  const userClub = career.clubs[career.userClubId];
  const league = career.leagues[userClub.leagueId];
  const standings = sortStandingsWithHeadToHead(
    Object.values(career.leagueStandings[league.id]),
    career.leagueFixtures[league.id]
  );
  const rank = standings.findIndex((s) => s.clubId === userClub.id) + 1;
  const userStanding = standings[rank - 1];

  const { leagueFixture, europeanFixture } = getUserFixtureForWeek(career, career.currentWeek);
  const nextFixture =
    europeanFixture && !europeanFixture.played
      ? europeanFixture
      : leagueFixture && !leagueFixture.played
        ? leagueFixture
        : null;

  const transferWin = isTransferWindowOpen(career.currentWeek);

  const homeClub = nextFixture ? career.clubs[nextFixture.homeClubId] : null;
  const awayClub = nextFixture ? career.clubs[nextFixture.awayClubId] : null;
  const homeRatings = homeClub ? calculateTeamRatings(homeClub.tactics, career.players) : null;
  const awayRatings = awayClub ? calculateTeamRatings(awayClub.tactics, career.players) : null;

  const injuredCount = userClub.playerIds.filter((id) => Boolean(career.players[id]?.injury)).length;
  const suspendedCount = userClub.playerIds.filter((id) => (career.players[id]?.suspensionMatches || 0) > 0).length;

  return (
    <div className="space-y-5">
      {/* Hero Next Match Card */}
      <div className="relative rounded-3xl overflow-hidden border border-slate-800/90 bg-[#0B1528]">
        <img
          src="/src/assets/images/stadium_hero_banner_1795716741081.jpg"
          alt="Maç günü stadyumu"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="relative p-5 sm:p-6 space-y-5 bg-gradient-to-r from-[#070E1C]/95 via-[#0B1528]/85 to-[#070E1C]/90">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-emerald-400">
              {nextFixture ? nextFixture.roundLabel : `${career.currentWeek}. Hafta Tamamlandı`}
              {nextFixture && nextFixture.competitionType !== 'LEAGUE'
                ? ` · ${career.europeanCups[nextFixture.competitionType].name}`
                : ` · ${league.country} ${league.name}`}
            </span>
            <span className="text-slate-400">{transferWin.label}</span>
          </div>

          {nextFixture && homeClub && awayClub && homeRatings && awayRatings ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center justify-between sm:justify-start gap-4 sm:gap-8 flex-1">
                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest colors={homeClub.colors} shortName={homeClub.shortName} size={52} />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base sm:text-lg text-white truncate">
                      {homeClub.name}
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      Ev · Güç {homeRatings.overall} · {homeClub.tactics.formation}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {PLAY_STYLES[homeClub.tactics.playStyle].name}
                    </div>
                  </div>
                </div>

                <div className="font-display font-extrabold text-xl text-slate-500 shrink-0">VS</div>

                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest colors={awayClub.colors} shortName={awayClub.shortName} size={52} />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base sm:text-lg text-white truncate">
                      {awayClub.name}
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      Dep · Güç {awayRatings.overall} · {awayClub.tactics.formation}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {PLAY_STYLES[awayClub.tactics.playStyle].name}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  onClick={() =>
                    onAnalyzeClub(nextFixture.homeClubId === userClub.id ? nextFixture.awayClubId : nextFixture.homeClubId)
                  }
                  className="h-12 px-4 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <Crosshair className="w-4 h-4 text-sky-400" />
                  <span>Rakibi Analiz Et</span>
                </button>
                <button
                  onClick={() => onPlayMatch(nextFixture)}
                  className="h-12 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Maça Çık (2D)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Bu hafta takımının oynayacağı maç kalmadı
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Diğer lig ve Avrupa kupası maçlarını simüle ederek bir sonraki haftaya geçebilirsin.
                </p>
              </div>
              <button
                onClick={onAdvanceWeek}
                className="h-12 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 shrink-0 transition-colors"
              >
                <span>Haftayı İlerlet</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          onClick={() => onNavigate('LEAGUE_TABLE')}
          className="p-4 rounded-2xl bg-[#0C172D] hover:bg-[#11203D] border border-slate-800/80 text-left transition-colors"
        >
          <div className="text-xs text-slate-400">Lig Sıralaması</div>
          <div className="mt-1 font-display font-bold text-2xl text-white tabular-nums">
            {rank}. <span className="text-sm font-normal text-slate-400">/ 16</span>
          </div>
          <div className="mt-1 text-xs text-emerald-400 font-mono tabular-nums">
            {userStanding?.points || 0} Puan · {userStanding?.form.join(' ') || '-'}
          </div>
        </button>

        <button
          onClick={() => onNavigate('FINANCE')}
          className="p-4 rounded-2xl bg-[#0C172D] hover:bg-[#11203D] border border-slate-800/80 text-left transition-colors"
        >
          <div className="text-xs text-slate-400">Kulüp Kasası</div>
          <div className="mt-1 font-mono font-bold text-xl text-white tabular-nums">
            {formatEuro(userClub.finances.balance)}
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
            Transfer: {formatEuro(userClub.finances.transferBudget)}
          </div>
        </button>

        <button
          onClick={() => onNavigate('SQUAD')}
          className="p-4 rounded-2xl bg-[#0C172D] hover:bg-[#11203D] border border-slate-800/80 text-left transition-colors"
        >
          <div className="text-xs text-slate-400">Kadro Durumu</div>
          <div className="mt-1 font-display font-bold text-2xl text-white tabular-nums">
            {userClub.playerIds.length} <span className="text-sm font-normal text-slate-400">Futbolcu</span>
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            {injuredCount} Sakat · {suspendedCount} Cezalı
          </div>
        </button>

        <button
          onClick={() => onNavigate('MANAGER_PROFILE')}
          className="p-4 rounded-2xl bg-[#0C172D] hover:bg-[#11203D] border border-slate-800/80 text-left transition-colors"
        >
          <div className="text-xs text-slate-400">Menajer İtibarı</div>
          <div className="mt-1 font-mono font-bold text-2xl text-emerald-400 tabular-nums">
            {career.manager.reputation}
            <span className="text-sm text-slate-500">/100</span>
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            {career.manager.wins}G {career.manager.draws}B {career.manager.losses}M
          </div>
        </button>
      </div>

      {/* Quick Menu Shortcuts (Ideal for mobile thumb reach) */}
      <div>
        <h3 className="font-display font-bold text-sm text-slate-300 mb-2.5">Hızlı Erişim</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { id: 'TACTICS' as ScreenId, label: 'Taktik Tahtası', sub: userClub.tactics.formation, icon: LayoutGrid },
            { id: 'OPPONENT_ANALYSIS' as ScreenId, label: 'Rakip Analizi', sub: 'Taktik & Zayıf Nokta', icon: Crosshair },
            { id: 'TRANSFERS' as ScreenId, label: 'Transfer Merkezi', sub: `${career.incomingOffers.length} Gelen Teklif`, icon: ArrowLeftRight },
            { id: 'MARKET_TRANSFERS' as ScreenId, label: 'Kulüp Transferleri', sub: `${career.transferHistory.length} Piyasa Hamlesi`, icon: TrendingUp },
            { id: 'LEAGUE_TABLE' as ScreenId, label: '20 Lig Sıralaması', sub: `${league.name}`, icon: Trophy },
            { id: 'EUROPEAN_CUPS' as ScreenId, label: 'Avrupa Kupaları', sub: 'ŞL · AL · KL', icon: Globe },
            { id: 'FIXTURES' as ScreenId, label: 'Fikstür & Sonuçlar', sub: '30 Haftalık Takvim', icon: Calendar },
            { id: 'SQUAD' as ScreenId, label: 'Kadro & Sakatlık', sub: `${userClub.playerIds.length} Oyuncu`, icon: Users },
            { id: 'FINANCE' as ScreenId, label: 'Finans & Bütçe', sub: 'Gelir / Gider', icon: Wallet },
            { id: 'MANAGER_PROFILE' as ScreenId, label: 'Kariyer Profili', sub: career.manager.name, icon: UserCheck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className="p-3.5 rounded-2xl bg-[#0C172D] hover:bg-[#11203D] border border-slate-800/80 text-left flex items-center gap-3 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs sm:text-sm text-white truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-400 truncate">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* News & Recent Transfers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-3">
          <h3 className="font-display font-bold text-sm text-white">Kulüp Haberleri</h3>
          <div className="space-y-2.5">
            {career.news.slice(0, 5).map((n) => (
              <div key={n.id} className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/60">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-0.5">
                  <span className="text-emerald-400 font-medium">{n.category}</span>
                  <span>{n.week}. Hafta</span>
                </div>
                <div className="font-semibold text-xs text-white">{n.title}</div>
                <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">{n.body}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-white">Son Avrupa Transferleri</h3>
            <button
              onClick={() => onNavigate('MARKET_TRANSFERS')}
              className="text-xs text-emerald-400 hover:underline"
            >
              Tümünü Gör
            </button>
          </div>
          {career.transferHistory.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Sezonda henüz tamamlanan transfer yok.
            </div>
          ) : (
            <div className="space-y-2">
              {career.transferHistory.slice(0, 6).map((tr) => (
                <div
                  key={tr.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#070E1C] border border-slate-800/60 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {tr.playerName} <span className="text-slate-400 font-mono">({tr.playerOverall})</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {tr.fromClubName} → {tr.toClubName}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-emerald-400 tabular-nums shrink-0">
                    {tr.type === 'LOAN' ? 'Kiralık' : formatEuro(tr.fee)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
