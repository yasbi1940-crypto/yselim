import React, { useMemo, useState } from 'react';
import { Globe, Search } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { sortStandingsWithHeadToHead } from '../engine/matchEngine';
import { CareerState } from '../types/game';

interface LeagueTableScreenProps {
  career: CareerState;
  onSelectPlayer: (playerId: string) => void;
  onAnalyzeClub: (clubId: string) => void;
}

export const LeagueTableScreen: React.FC<LeagueTableScreenProps> = ({
  career,
  onSelectPlayer,
  onAnalyzeClub,
}) => {
  const userClub = career.clubs[career.userClubId];
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(userClub.leagueId);
  const [viewMode, setViewMode] = useState<'TABLE' | 'ALL_LEAGUES' | 'SCORERS' | 'ASSISTS'>('TABLE');

  const leaguesList = useMemo(() => Object.values(career.leagues), [career.leagues]);
  const league = career.leagues[selectedLeagueId];

  const standings = useMemo(
    () =>
      sortStandingsWithHeadToHead(
        Object.values(career.leagueStandings[selectedLeagueId] || {}),
        career.leagueFixtures[selectedLeagueId] || []
      ),
    [career.leagueStandings, career.leagueFixtures, selectedLeagueId]
  );

  const allLeagueSummaries = useMemo(() => {
    return leaguesList.map((lg) => {
      const sorted = sortStandingsWithHeadToHead(
        Object.values(career.leagueStandings[lg.id] || {}),
        career.leagueFixtures[lg.id] || []
      );
      return {
        league: lg,
        leader: sorted[0] ? { standing: sorted[0], club: career.clubs[sorted[0].clubId] } : null,
        runnerUp: sorted[1] ? { standing: sorted[1], club: career.clubs[sorted[1].clubId] } : null,
        third: sorted[2] ? { standing: sorted[2], club: career.clubs[sorted[2].clubId] } : null,
      };
    });
  }, [leaguesList, career.leagueStandings, career.leagueFixtures, career.clubs]);

  const leaguePlayers = useMemo(() => {
    if (!league) return [];
    return league.clubIds
      .flatMap((cid) =>
        (career.clubs[cid]?.playerIds || []).map((pid) => ({
          player: career.players[pid],
          club: career.clubs[cid],
        }))
      )
      .filter((x) => Boolean(x.player));
  }, [league, career.clubs, career.players]);

  const topScorers = useMemo(
    () =>
      [...leaguePlayers]
        .sort((a, b) => b.player.seasonStats.goals - a.player.seasonStats.goals)
        .slice(0, 15),
    [leaguePlayers]
  );

  const topAssists = useMemo(
    () =>
      [...leaguePlayers]
        .sort((a, b) => b.player.seasonStats.assists - a.player.seasonStats.assists)
        .slice(0, 15),
    [leaguePlayers]
  );

  if (!league) return null;

  const getZoneIndicator = (pos: number) => {
    if (pos <= league.uclSpots) return 'bg-emerald-500';
    if (pos <= league.uclSpots + league.uelSpots) return 'bg-sky-500';
    if (pos <= league.uclSpots + league.uelSpots + league.ueclSpots) return 'bg-amber-400';
    if (pos > 16 - league.relegationSpots) return 'bg-rose-500';
    return 'bg-transparent';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">20 Avrupa Ligi Sıralamaları</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Tüm Avrupa liglerinin puan durumunu, liderlerini, gol/asist krallıklarını incele ve takımların taktiğini analiz et
          </p>
        </div>

        <select
          value={selectedLeagueId}
          onChange={(e) => {
            setSelectedLeagueId(e.target.value);
            if (viewMode === 'ALL_LEAGUES') setViewMode('TABLE');
          }}
          className="h-11 px-3 rounded-xl bg-[#0C172D] border border-slate-800 text-xs text-white"
        >
          {leaguesList.map((lg) => (
            <option key={lg.id} value={lg.id}>
              {lg.flag} {lg.country} — {lg.name} {lg.id === userClub.leagueId ? '(Senin Ligin)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Quick 20-Country Flag Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {leaguesList.map((lg) => {
          const active = lg.id === selectedLeagueId && viewMode !== 'ALL_LEAGUES';
          const isUserLeague = lg.id === userClub.leagueId;
          return (
            <button
              key={lg.id}
              onClick={() => {
                setSelectedLeagueId(lg.id);
                if (viewMode === 'ALL_LEAGUES') setViewMode('TABLE');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border transition-colors ${
                active
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold'
                  : isUserLeague
                    ? 'bg-[#0C172D] text-emerald-300 border-emerald-500/40'
                    : 'bg-[#0C172D] text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <span>{lg.flag}</span>
              <span>{lg.country}</span>
            </button>
          );
        })}
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'TABLE' as const, label: `${league.flag} ${league.name}` },
          { id: 'ALL_LEAGUES' as const, label: '20 Lig Genel Bakış' },
          { id: 'SCORERS' as const, label: 'Gol Krallığı' },
          { id: 'ASSISTS' as const, label: 'Asist Krallığı' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setViewMode(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px] whitespace-nowrap ${
              viewMode === t.id
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#0C172D] text-slate-300 border border-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {viewMode === 'ALL_LEAGUES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {allLeagueSummaries.map(({ league: lg, leader, runnerUp, third }) => {
            const isUserLeague = lg.id === userClub.leagueId;
            return (
              <div
                key={lg.id}
                className={`rounded-2xl bg-[#0C172D] border p-4 space-y-2.5 ${
                  isUserLeague ? 'border-emerald-500/50' : 'border-slate-800/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg">{lg.flag}</span>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white truncate">
                        {lg.country} · {lg.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Seviye {lg.tier} · ŞL: {lg.uclSpots} · AL: {lg.uelSpots} · KL: {lg.ueclSpots}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedLeagueId(lg.id);
                      setViewMode('TABLE');
                    }}
                    className="h-8 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold shrink-0 flex items-center gap-1"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Tablo</span>
                  </button>
                </div>

                <div className="space-y-1.5 text-xs">
                  {[
                    { pos: 1, item: leader },
                    { pos: 2, item: runnerUp },
                    { pos: 3, item: third },
                  ].map(({ pos, item }) =>
                    item?.club ? (
                      <div
                        key={pos}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#070E1C] border border-slate-800/70"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-emerald-400 w-4">{pos}.</span>
                          <ClubCrest colors={item.club.colors} shortName={item.club.shortName} size={18} />
                          <span className="text-white truncate">{item.club.name}</span>
                        </div>
                        <span className="font-mono font-bold text-slate-200 tabular-nums shrink-0">
                          {item.standing.points} P ({item.standing.played} O)
                        </span>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'TABLE' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                  <th className="py-3 pl-3 pr-2 w-8">#</th>
                  <th className="py-3 px-2">Kulüp</th>
                  <th className="py-3 px-2 text-center">O</th>
                  <th className="py-3 px-2 text-center">G</th>
                  <th className="py-3 px-2 text-center">B</th>
                  <th className="py-3 px-2 text-center">M</th>
                  <th className="py-3 px-2 text-center hidden sm:table-cell">A</th>
                  <th className="py-3 px-2 text-center hidden sm:table-cell">Y</th>
                  <th className="py-3 px-2 text-center">AV</th>
                  <th className="py-3 px-2 text-right text-white">P</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Analiz</th>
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
                    <tr
                      key={st.clubId}
                      onClick={() => !isUser && onAnalyzeClub(club.id)}
                      className={
                        isUser
                          ? 'bg-emerald-500/10 font-semibold'
                          : 'hover:bg-slate-800/40 cursor-pointer transition-colors'
                      }
                    >
                      <td className="py-2.5 pl-3 pr-2 font-mono tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-1.5 h-4 rounded-full ${getZoneIndicator(pos)}`} />
                          <span className={isUser ? 'text-emerald-300' : 'text-slate-300'}>{pos}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2 min-w-[135px]">
                          <ClubCrest colors={club.colors} shortName={club.shortName} size={22} />
                          <span className={`truncate ${isUser ? 'text-emerald-300' : 'text-white'}`}>
                            {club.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.played}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.won}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.drawn}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">{st.lost}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-400 hidden sm:table-cell">
                        {st.goalsFor}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-400 hidden sm:table-cell">
                        {st.goalsAgainst}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-300">
                        {gd > 0 ? `+${gd}` : gd}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-white tabular-nums">
                        {st.points}
                      </td>
                      <td className="py-2.5 px-3 text-right hidden sm:table-cell">
                        {!isUser && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300">
                            <Search className="w-3 h-3" />
                            <span>Taktik</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Zone Legend */}
          <div className="flex flex-wrap items-center gap-4 px-2 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Şampiyonlar Ligi
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Avrupa Ligi
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Konferans Ligi
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Küme Düşme Hattı
            </span>
          </div>
        </div>
      )}

      {(viewMode === 'SCORERS' || viewMode === 'ASSISTS') && (
        <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70">
          {(viewMode === 'SCORERS' ? topScorers : topAssists).map(({ player, club }, i) => (
            <button
              key={player.id}
              onClick={() => onSelectPlayer(player.id)}
              className="w-full p-3.5 hover:bg-slate-800/40 flex items-center justify-between gap-3 text-left text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono font-bold text-slate-400 w-5 tabular-nums">{i + 1}.</span>
                <ClubCrest colors={club.colors} shortName={club.shortName} size={24} />
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {player.firstName} {player.lastName}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {club.name} · {player.position}
                  </div>
                </div>
              </div>
              <div className="font-mono font-bold text-base text-emerald-400 tabular-nums shrink-0">
                {viewMode === 'SCORERS' ? player.seasonStats.goals : player.seasonStats.assists}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
