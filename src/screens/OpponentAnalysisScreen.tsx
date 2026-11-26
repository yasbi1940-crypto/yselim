import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Crosshair, Shield, Sparkles, Target, TrendingUp } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { getUserFixtureForWeek } from '../engine/careerEngine';
import { sortStandingsWithHeadToHead } from '../engine/matchEngine';
import {
  calculateTeamRatings,
  FORMATIONS,
  getSlotEffectiveOverall,
  PLAY_STYLES,
} from '../engine/tactics';
import { CareerState, FormationId, PlayStyleId } from '../types/game';

interface OpponentAnalysisScreenProps {
  career: CareerState;
  initialClubId?: string | null;
  onSelectPlayer: (playerId: string) => void;
  onApplyCounterTactic: (formation: FormationId, playStyle: PlayStyleId) => void;
}

export const OpponentAnalysisScreen: React.FC<OpponentAnalysisScreenProps> = ({
  career,
  initialClubId,
  onSelectPlayer,
  onApplyCounterTactic,
}) => {
  const userClub = career.clubs[career.userClubId];

  // Determine next upcoming opponent automatically if no initialClubId is provided
  const nextOpponentId = useMemo(() => {
    const { leagueFixture, europeanFixture } = getUserFixtureForWeek(career, career.currentWeek);
    const fx =
      europeanFixture && !europeanFixture.played
        ? europeanFixture
        : leagueFixture && !leagueFixture.played
          ? leagueFixture
          : null;
    if (fx) {
      return fx.homeClubId === userClub.id ? fx.awayClubId : fx.homeClubId;
    }
    const userLeague = career.leagues[userClub.leagueId];
    return userLeague.clubIds.find((cid) => cid !== userClub.id) || userClub.id;
  }, [career, userClub.id, userClub.leagueId]);

  const defaultClubId =
    initialClubId && initialClubId !== userClub.id && career.clubs[initialClubId]
      ? initialClubId
      : nextOpponentId;

  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(
    career.clubs[defaultClubId]?.leagueId || userClub.leagueId
  );
  const [selectedClubId, setSelectedClubId] = useState<string>(defaultClubId);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const selectedClub = career.clubs[selectedClubId] || career.clubs[nextOpponentId];
  const selectedLeague = career.leagues[selectedClub.leagueId];

  const handleLeagueChange = (lid: string) => {
    setSelectedLeagueId(lid);
    const lg = career.leagues[lid];
    if (lg) {
      const firstOpp = lg.clubIds.find((cid) => cid !== userClub.id) || lg.clubIds[0];
      if (firstOpp) setSelectedClubId(firstOpp);
    }
    setAppliedBanner(null);
  };

  const userRatings = useMemo(
    () => calculateTeamRatings(userClub.tactics, career.players),
    [userClub.tactics, career.players]
  );
  const oppRatings = useMemo(
    () => calculateTeamRatings(selectedClub.tactics, career.players),
    [selectedClub.tactics, career.players]
  );

  const oppLeagueStanding = useMemo(() => {
    const standings = sortStandingsWithHeadToHead(
      Object.values(career.leagueStandings[selectedClub.leagueId] || {}),
      career.leagueFixtures[selectedClub.leagueId] || []
    );
    const idx = standings.findIndex((s) => s.clubId === selectedClub.id);
    return { rank: idx !== -1 ? idx + 1 : null, standing: idx !== -1 ? standings[idx] : null };
  }, [career.leagueStandings, career.leagueFixtures, selectedClub.leagueId, selectedClub.id]);

  const oppLineupPlayers = useMemo(() => {
    return selectedClub.tactics.lineupIds
      .slice(0, 11)
      .map((pid) => career.players[pid])
      .filter(Boolean);
  }, [selectedClub.tactics.lineupIds, career.players]);

  const oppKeyThreats = useMemo(() => {
    return [...oppLineupPlayers]
      .filter((p) => p.position !== 'KL')
      .sort((a, b) => b.overall - a.overall || b.seasonStats.goals - a.seasonStats.goals)
      .slice(0, 3);
  }, [oppLineupPlayers]);

  const oppUnavailable = useMemo(() => {
    return selectedClub.playerIds
      .map((pid) => career.players[pid])
      .filter((p) => p && (Boolean(p.injury) || p.suspensionMatches > 0));
  }, [selectedClub.playerIds, career.players]);

  // Tactical counter-recommendation logic
  const tacticalAdvice = useMemo(() => {
    const oppStyle = selectedClub.tactics.playStyle;
    const oppFormation = selectedClub.tactics.formation;
    let recStyle: PlayStyleId = 'PAS_OYUNU';
    let recFormation: FormationId = userClub.tactics.formation;
    const notes: string[] = [];

    if (oppStyle === 'YUKSEK_PRES') {
      recStyle = 'KONTRA_ATAK';
      recFormation = '4-2-3-1';
      notes.push('Rakip yüksek pres uyguluyor; savunma arkasına hızlı kontra çıkışlar boşluk bulacaktır.');
    } else if (oppStyle === 'SAVUNMA_AGIRLIKLI') {
      recStyle = 'KANAT_OYUNU';
      recFormation = '4-3-3';
      notes.push('Katı savunma bloğunu açmak için kanatları geniş kullanmak ve oyunu açmak etkili olur.');
    } else if (oppStyle === 'KONTRA_ATAK') {
      recStyle = 'TOPA_SAHIP_OLMA';
      recFormation = '4-2-3-1';
      notes.push('Rakip hızlı geçiş kovalıyor; topa sahip olup kaptırılan topları ön libero ikilisiyle kesmelisin.');
    } else if (oppStyle === 'KANAT_OYUNU') {
      recStyle = 'PAS_OYUNU';
      recFormation = '4-4-2';
      notes.push('Kanat ortalarını engellemek için kenarları kapatıp merkez pas oyunuyla kontrolü ele alabilirsin.');
    } else if (oppStyle === 'TOPA_SAHIP_OLMA') {
      recStyle = 'YUKSEK_PRES';
      recFormation = '4-3-3';
      notes.push('Pas ritmini bozmak için önde baskı veya disiplinli kontra atak geçişleri sonuç verebilir.');
    } else {
      recStyle = oppRatings.overall > userRatings.overall + 3 ? 'KONTRA_ATAK' : 'YUKSEK_PRES';
      recFormation = '4-2-3-1';
      notes.push('Dengeli pas oyununa karşı orta saha kalabalığıyla baskı kurmak avantaj getirir.');
    }

    const weakestSector =
      oppRatings.defense <= oppRatings.midfield && oppRatings.defense <= oppRatings.attack
        ? `Savunma hattı (${oppRatings.defense}) rakibin en kırılgan bölgesi; doğrudan hücum baskısı kurabilirsin.`
        : oppRatings.midfield <= oppRatings.attack
          ? `Orta saha (${oppRatings.midfield}) görece daha zayıf; merkez üstünlüğü maçı çözer.`
          : `Hücum hattı (${oppRatings.attack}) daha düşük reytingli; savunma çizgini biraz öne çıkarabilirsin.`;

    const strongestSector =
      oppRatings.attack >= oppRatings.midfield && oppRatings.attack >= oppRatings.defense
        ? `Rakibin en tehlikeli bölgesi hücum (${oppRatings.attack}); savunma disiplininden taviz verme.`
        : oppRatings.midfield >= oppRatings.defense
          ? `Orta saha (${oppRatings.midfield}) çok güçlü; pas kanallarını daraltmak kritik.`
          : `Savunma hattı (${oppRatings.defense}) oldukça sağlam; sabırlı hücum ve duran toplar önemli.`;

    if (oppFormation === '3-5-2' || oppFormation === '3-4-3') {
      notes.push(`${oppFormation} dizilişi 3 stoperle oynadığı için kanat beklerin arkasındaki koridorlar hedeflenebilir.`);
    } else if (oppFormation === '5-3-2') {
      notes.push('5-3-2 kapalı savunmasına karşı uzaktan şut ve kanat bindirmeleri kilidi açar.');
    }

    return {
      recStyle,
      recFormation,
      notes,
      weakestSector,
      strongestSector,
    };
  }, [selectedClub.tactics.playStyle, selectedClub.tactics.formation, oppRatings, userRatings.overall, userClub.tactics.formation]);

  const oppFormDef = FORMATIONS[selectedClub.tactics.formation];
  const oppStyleMeta = PLAY_STYLES[selectedClub.tactics.playStyle];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Rakip Taktik Analizi</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Rakiplerin dizilişini, oyun stilini, ilk 11 yerleşimini ve karşı taktik önerilerini incele
          </p>
        </div>

        {nextOpponentId !== userClub.id && (
          <button
            onClick={() => {
              const c = career.clubs[nextOpponentId];
              if (c) {
                setSelectedLeagueId(c.leagueId);
                setSelectedClubId(c.id);
                setAppliedBanner(null);
              }
            }}
            className="h-10 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Crosshair className="w-4 h-4" />
            <span>Sıradaki Rakibi Seç ({career.clubs[nextOpponentId]?.shortName})</span>
          </button>
        )}
      </div>

      {/* League & Club Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#0C172D] border border-slate-800/80">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Lig Seçimi</label>
          <select
            value={selectedLeagueId}
            onChange={(e) => handleLeagueChange(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white"
          >
            {Object.values(career.leagues).map((lg) => (
              <option key={lg.id} value={lg.id}>
                {lg.flag} {lg.country} — {lg.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">İncelenecek Kulüp</label>
          <select
            value={selectedClub.id}
            onChange={(e) => {
              setSelectedClubId(e.target.value);
              setAppliedBanner(null);
            }}
            className="w-full h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white"
          >
            {(career.leagues[selectedLeagueId]?.clubIds || []).map((cid) => {
              const c = career.clubs[cid];
              if (!c) return null;
              return (
                <option key={cid} value={cid}>
                  {c.name} ({c.reputation} İtibar · {c.tactics.formation})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {appliedBanner && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{appliedBanner}</span>
        </div>
      )}

      {/* Opponent Overview Card */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <ClubCrest colors={selectedClub.colors} shortName={selectedClub.shortName} size={52} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display font-bold text-lg text-white truncate">{selectedClub.name}</h2>
              {selectedClub.id === nextOpponentId && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  SIRADAKİ RAKİP
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {selectedLeague?.flag} {selectedLeague?.country} {selectedLeague?.name}
              {oppLeagueStanding.rank ? ` · ${oppLeagueStanding.rank}. Sıra (${oppLeagueStanding.standing?.points || 0} P)` : ''}
              {' · '}İtibar: {selectedClub.reputation}
            </div>
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Diziliş: {selectedClub.tactics.formation}
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30">
                Stil: {oppStyleMeta.name}
              </span>
              {oppLeagueStanding.standing && oppLeagueStanding.standing.form.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 ml-1">
                  Form:
                  {oppLeagueStanding.standing.form.map((f, idx) => (
                    <span
                      key={idx}
                      className={`w-5 h-5 rounded flex items-center justify-center font-mono font-bold text-[10px] ${
                        f === 'G'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : f === 'B'
                            ? 'bg-slate-700 text-slate-200'
                            : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {f}
                    </span>
                  ))}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-300 bg-[#070E1C] border border-slate-800 rounded-xl p-3 max-w-sm">
          <div className="font-semibold text-white mb-0.5">{oppStyleMeta.name} Özelliği</div>
          <div className="text-slate-400 leading-relaxed">{oppStyleMeta.shortDesc}</div>
        </div>
      </div>

      {/* Main Analysis Grid: Tactical Pitch + Sector Comparison & Counter Tactics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Visual Tactical Pitch (Opponent XI) */}
        <div className="lg:col-span-6 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-white">
              Rakip İlk 11 Yerleşimi ({selectedClub.tactics.formation})
            </h3>
            <span className="text-[11px] text-slate-400">Oyuncuya dokunup profili incele</span>
          </div>

          <div className="relative w-full aspect-[3/4] max-h-[500px] rounded-2xl overflow-hidden border border-emerald-500/30 bg-[#0B4628] select-none shadow-xl">
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 28px, transparent 28px, transparent 56px)',
              }}
            />
            <div className="absolute inset-3 border-2 border-white/40 rounded-lg pointer-events-none" />
            <div className="absolute left-3 right-3 top-1/2 h-0.5 bg-white/40 pointer-events-none" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-white/40 pointer-events-none" />
            <div className="absolute left-1/4 right-1/4 top-3 h-14 border-2 border-t-0 border-white/40 pointer-events-none" />
            <div className="absolute left-1/4 right-1/4 bottom-3 h-14 border-2 border-b-0 border-white/40 pointer-events-none" />

            {selectedClub.tactics.lineupIds.slice(0, 11).map((pid, idx) => {
              const player = career.players[pid];
              const slot = oppFormDef.slots[idx];
              if (!player || !slot) return null;
              const coord = selectedClub.tactics.customSlots[idx] || slot.coord || { x: 50, y: 50 };
              const eff = getSlotEffectiveOverall(player, slot, selectedClub.tactics.customSlots[idx]);
              return (
                <button
                  key={pid}
                  onClick={() => onSelectPlayer(pid)}
                  style={{ left: `${coord.x}%`, top: `${coord.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group"
                >
                  <div
                    className="w-10 h-10 rounded-full border-2 border-white shadow-lg flex flex-col items-center justify-center text-[11px] font-mono font-extrabold text-white group-hover:scale-110 transition-transform"
                    style={{
                      backgroundColor: idx === 0 ? '#D97706' : selectedClub.colors.primary,
                    }}
                  >
                    <span>{eff.effectiveOverall}</span>
                  </div>
                  <span className="mt-1 px-1.5 py-0.5 rounded bg-[#070E1C]/90 text-[10px] font-medium text-white whitespace-nowrap max-w-[90px] truncate border border-slate-700/70">
                    {eff.assignedLabel} · {player.lastName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Sector Comparison, Threats, Counter Tactics */}
        <div className="lg:col-span-6 space-y-4">
          {/* Sector Comparison */}
          <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                <span>Güç Karşılaştırması (Biz vs {selectedClub.shortName})</span>
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              {[
                { label: 'Hücum Gücü', us: userRatings.attack, them: oppRatings.attack },
                { label: 'Orta Saha', us: userRatings.midfield, them: oppRatings.midfield },
                { label: 'Savunma Gücü', us: userRatings.defense, them: oppRatings.defense },
                { label: 'Genel Ortalama', us: userRatings.overall, them: oppRatings.overall },
              ].map((row) => {
                const diff = row.us - row.them;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-400 tabular-nums">{row.us}</span>
                      <span className="text-slate-300 font-medium">
                        {row.label}{' '}
                        <span
                          className={`font-mono text-[11px] ${
                            diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-rose-400' : 'text-slate-400'
                          }`}
                        >
                          ({diff > 0 ? `+${diff}` : diff})
                        </span>
                      </span>
                      <span className="font-mono font-bold text-sky-400 tabular-nums">{row.them}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 h-2">
                      <div className="bg-slate-800 rounded-l-full overflow-hidden flex justify-end">
                        <div className="bg-emerald-500 h-full rounded-l-full" style={{ width: `${row.us}%` }} />
                      </div>
                      <div className="bg-slate-800 rounded-r-full overflow-hidden">
                        <div className="bg-sky-500 h-full rounded-r-full" style={{ width: `${row.them}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Counter-Tactics Scouting Report */}
          <div className="rounded-2xl bg-[#0C172D] border border-emerald-500/30 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>Karşı Taktik & Analiz Raporu</span>
              </h3>
              <button
                onClick={() => {
                  onApplyCounterTactic(tacticalAdvice.recFormation, tacticalAdvice.recStyle);
                  setAppliedBanner(
                    `Önerilen karşı taktik (${tacticalAdvice.recFormation} · ${PLAY_STYLES[tacticalAdvice.recStyle].name}) takımına uygulandı!`
                  );
                }}
                className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] transition-colors shrink-0"
              >
                Karşı Taktiği Uygula
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Önerilen Plan:</span>
              <span className="font-mono font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                {tacticalAdvice.recFormation}
              </span>
              <span className="font-semibold text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded">
                {PLAY_STYLES[tacticalAdvice.recStyle].name}
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
              {tacticalAdvice.notes.map((n, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Target className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{n}</span>
                </div>
              ))}
              <div className="flex items-start gap-2">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span>{tacticalAdvice.weakestSector}</span>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{tacticalAdvice.strongestSector}</span>
              </div>
            </div>
          </div>

          {/* Key Threats & Missing Players */}
          <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-3">
            <h3 className="font-display font-bold text-sm text-white">Kilit Oyuncular ve Eksikler</h3>
            <div className="space-y-1.5">
              {oppKeyThreats.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onSelectPlayer(p.id)}
                  className="w-full p-2.5 rounded-xl bg-[#070E1C] border border-slate-800/70 hover:border-emerald-500/40 flex items-center justify-between text-xs text-left"
                >
                  <div>
                    <span className="font-semibold text-white">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="text-slate-400 ml-2">
                      {p.position} · {p.seasonStats.goals} Gol · {p.seasonStats.assists} Asist
                    </span>
                  </div>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">{p.overall} GÇ</span>
                </button>
              ))}
            </div>

            {oppUnavailable.length > 0 && (
              <div className="pt-1 text-[11px] text-amber-300">
                Sakat / Cezalı Eksikler:{' '}
                {oppUnavailable
                  .slice(0, 4)
                  .map((p) => `${p.lastName} (${p.injury ? `${p.injury.weeksRemaining}h sakat` : `${p.suspensionMatches}m cezalı`})`)
                  .join(', ')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
