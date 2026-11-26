import React, { useState } from 'react';
import { Activity, AlertTriangle, Check, ShieldAlert, X } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { PlayerAvatar } from '../components/PlayerAvatar';
import {
  canClubSellPlayer,
  evaluatePlayerWillingness,
  getSellerValuationDetails,
  isTransferWindowOpen,
  roundTransferFee,
} from '../engine/careerEngine';
import { CareerState, Player } from '../types/game';
import { formatDateTR, formatEuro, formatEuroFull } from '../utils/storage';

interface PlayerProfileModalProps {
  career: CareerState;
  playerId: string;
  onClose: () => void;
  onUpdatePlayer: (playerId: string, updater: (p: Player) => Player) => void;
  onOfferPlayerToClubs: (playerId: string, askingPrice?: number) => { offersCreated: number; message: string };
  onSubmitOffer: (
    playerId: string,
    type: 'BUY' | 'LOAN',
    fee: number,
    wage: number,
    years: number,
    optionToBuyFee: number | null
  ) => { result: 'ACCEPTED' | 'COUNTERED' | 'REJECTED'; message: string; counterFee?: number };
  onRenewContract: (playerId: string, newWage: number, newYears: number) => { accepted: boolean; message: string };
  onExerciseBuyOption: (playerId: string) => { success: boolean; message: string };
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  career,
  playerId,
  onClose,
  onUpdatePlayer,
  onOfferPlayerToClubs,
  onSubmitOffer,
  onRenewContract,
  onExerciseBuyOption,
}) => {
  const player = career.players[playerId];
  const club = Object.values(career.clubs).find((c) => c.playerIds.includes(playerId));
  const userClub = career.clubs[career.userClubId];
  const userLeague = career.leagues[userClub.leagueId];

  const isOwnPlayer = club?.id === userClub.id;
  const transferWin = isTransferWindowOpen(career.currentWeek);

  const externalValuation =
    player && club && !isOwnPlayer ? getSellerValuationDetails(player, club, userClub) : null;

  const [mode, setMode] = useState<'INFO' | 'BUY' | 'LOAN' | 'RENEW'>('INFO');
  const [offerFee, setOfferFee] = useState<number>(
    externalValuation ? externalValuation.minAccept : player ? Math.round(player.marketValue) : 1_000_000
  );
  const [askingPrice, setAskingPrice] = useState<number>(
    player ? roundTransferFee(player.askingPrice ?? player.marketValue) : 1_000_000
  );
  const [loanFee, setLoanFee] = useState<number>(player ? roundTransferFee(player.marketValue * 0.08) : 250_000);
  const [optionFee, setOptionFee] = useState<number>(
    externalValuation ? roundTransferFee(externalValuation.minAccept * 1.05) : player ? Math.round(player.marketValue * 1.1) : 2_000_000
  );
  const [useOption, setUseOption] = useState<boolean>(true);
  const [offerWage, setOfferWage] = useState<number>(
    player ? Math.round((player.annualWage * 1.08) / 10_000) * 10_000 : 250_000
  );
  const [offerYears, setOfferYears] = useState<number>(4);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!player) return null;

  const avgRating =
    player.seasonStats.ratedMatches > 0
      ? (player.seasonStats.totalRating / player.seasonStats.ratedMatches).toFixed(2)
      : '-';

  const willingness = !isOwnPlayer
    ? evaluatePlayerWillingness(player, userClub, userLeague, offerWage)
    : null;

  const sellEligibility = isOwnPlayer ? canClubSellPlayer(userClub, player, career.players) : null;

  const attrs: { label: string; value: number }[] = [
    { label: 'Hız', value: player.attributes.pace },
    { label: 'Şut', value: player.attributes.shooting },
    { label: 'Pas', value: player.attributes.passing },
    { label: 'Dripling', value: player.attributes.dribbling },
    { label: 'Savunma', value: player.attributes.defending },
    { label: 'Fizik', value: player.attributes.physical },
    { label: 'Dayanıklılık', value: player.attributes.stamina },
    { label: 'Kalecilik', value: player.attributes.goalkeeping },
  ];

  const attrColor = (v: number) =>
    v >= 82 ? 'bg-emerald-400' : v >= 70 ? 'bg-sky-400' : v >= 58 ? 'bg-amber-400' : 'bg-slate-500';

  const handleSendBuyOrLoan = (type: 'BUY' | 'LOAN') => {
    const res = onSubmitOffer(
      player.id,
      type,
      type === 'BUY' ? offerFee : loanFee,
      offerWage,
      offerYears,
      type === 'LOAN' && useOption ? optionFee : null
    );
    if (res.result === 'COUNTERED' && res.counterFee) {
      if (type === 'BUY') setOfferFee(res.counterFee);
      else setLoanFee(res.counterFee);
    }
    setFeedback({ ok: res.result === 'ACCEPTED', text: res.message });
  };

  const handleRenew = () => {
    const res = onRenewContract(player.id, offerWage, offerYears);
    setFeedback({ ok: res.accepted, text: res.message });
    if (res.accepted) setMode('INFO');
  };

  const handleBuyOption = () => {
    const res = onExerciseBuyOption(player.id);
    setFeedback({ ok: res.success, text: res.message });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-[#0B1528] border border-slate-800 rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <PlayerAvatar
              playerId={player.id}
              shirtNumber={player.shirtNumber}
              colors={club?.colors}
              size={60}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  {player.firstName} {player.lastName}
                </h2>
                <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums shrink-0">
                  {player.overall} GÇ
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 flex-wrap">
                <span className="font-semibold text-slate-200">{player.position}</span>
                <span>·</span>
                <span>{player.age} yaş ({formatDateTR(player.birthDate)})</span>
                <span>·</span>
                <span>{player.nationality}</span>
              </div>
              {club && (
                <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-300">
                  <ClubCrest colors={club.colors} shortName={club.shortName} size={18} />
                  <span>{club.name}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">
                    {player.isRealPlayer ? 'Gerçek Oyuncu' : 'Oluşturulan / Altyapı'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Status Warnings (Injury / Suspension / Loan) */}
          {(player.injury || player.suspensionMatches > 0 || player.loanInfo) && (
            <div className="space-y-2">
              {player.injury && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-xs text-rose-300">
                  <Activity className="w-4 h-4 shrink-0" />
                  <span>
                    Sakatlık: {player.injury.type} · İyileşme süresi: {player.injury.weeksRemaining} hafta
                  </span>
                </div>
              )}
              {player.suspensionMatches > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-300">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Cezalı: {player.suspensionMatches} maç kadroya alınamaz.</span>
                </div>
              )}
              {player.loanInfo && (
                <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between gap-2 text-xs text-sky-300">
                  <span>
                    Kiralık oyuncu ({career.clubs[player.loanInfo.fromClubId]?.name}) ·{' '}
                    {player.loanInfo.optionToBuyFee
                      ? `Satın alma opsiyonu: ${formatEuro(player.loanInfo.optionToBuyFee)}`
                      : 'Satın alma opsiyonu yok'}
                  </span>
                  {isOwnPlayer && player.loanInfo.optionToBuyFee && (
                    <button
                      onClick={handleBuyOption}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold shrink-0"
                    >
                      Opsiyonu Kullan
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.ok
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
              }`}
            >
              {feedback.ok ? <Check className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Core Contract & Value KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">Piyasa Değeri</div>
              <div className="mt-1 font-mono font-bold text-sm text-emerald-400 tabular-nums">
                {formatEuro(player.marketValue)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">Yıllık Maaş</div>
              <div className="mt-1 font-mono font-bold text-sm text-white tabular-nums">
                {formatEuro(player.annualWage)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">Potansiyel</div>
              <div className="mt-1 font-mono font-bold text-sm text-sky-400 tabular-nums">{player.potential}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">Sözleşme</div>
              <div className="mt-1 font-mono font-bold text-sm text-white tabular-nums">
                {player.contractYears} yıl · #{player.shirtNumber}
              </div>
            </div>
          </div>

          {mode === 'INFO' && (
            <>
              {/* 8 Player Attributes */}
              <div>
                <h3 className="font-display font-bold text-sm text-white mb-2.5">Oyuncu Özellikleri</h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                  {attrs.map((a) => (
                    <div key={a.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{a.label}</span>
                        <span className="font-mono font-bold text-white tabular-nums">{a.value}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${attrColor(a.value)}`} style={{ width: `${a.value}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Season Performance */}
              <div>
                <h3 className="font-display font-bold text-sm text-white mb-2.5">Sezon İstatistikleri</h3>
                <div className="grid grid-cols-5 gap-2 text-center">
                  {[
                    { l: 'Maç', v: player.seasonStats.appearances },
                    { l: 'Gol', v: player.seasonStats.goals },
                    { l: 'Asist', v: player.seasonStats.assists },
                    { l: 'Kart (S/K)', v: `${player.seasonStats.yellowCards}/${player.seasonStats.redCards}` },
                    { l: 'Ort. Puan', v: avgRating },
                  ].map((st) => (
                    <div key={st.l} className="p-2.5 rounded-xl bg-[#070E1C] border border-slate-800/80">
                      <div className="text-[10px] text-slate-400">{st.l}</div>
                      <div className="mt-0.5 font-mono font-bold text-sm text-white tabular-nums">{st.v}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Own Player Management Controls */}
              {isOwnPlayer && (
                <div className="p-4 rounded-2xl bg-[#070E1C] border border-slate-800/80 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-slate-300">Kadro, Satış & Antrenman Yönetimi</div>
                    {player.isTransferListed && (
                      <span className="text-[11px] font-semibold text-amber-300">Satış Listesinde</span>
                    )}
                  </div>

                  {/* Asking Price Slider */}
                  {!player.loanInfo && (
                    <div className="p-3 rounded-xl bg-[#0B1528] border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">İstenen Bonservis Bedeli</span>
                        <span className="font-mono font-bold text-emerald-400 tabular-nums">
                          {formatEuroFull(askingPrice)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={Math.max(50_000, roundTransferFee(player.marketValue * 0.65))}
                        max={Math.max(250_000, roundTransferFee(player.marketValue * 1.45))}
                        step={player.marketValue >= 10_000_000 ? 250_000 : 50_000}
                        value={askingPrice}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setAskingPrice(val);
                          onUpdatePlayer(player.id, (p) => ({ ...p, askingPrice: val }));
                        }}
                        className="w-full accent-emerald-500"
                      />
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Hızlı Satış ({formatEuro(roundTransferFee(player.marketValue * 0.85))})</span>
                        <span>Piyasa ({formatEuro(player.marketValue)})</span>
                        <span>Yüksek ({formatEuro(roundTransferFee(player.marketValue * 1.35))})</span>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {transferWin.open && !player.loanInfo && (
                      <button
                        disabled={!sellEligibility?.ok}
                        onClick={() => {
                          const res = onOfferPlayerToClubs(player.id, askingPrice);
                          setFeedback({ ok: res.offersCreated > 0, text: res.message });
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 transition-colors min-h-[40px]"
                      >
                        Kulüplere Öner (Teklif Al)
                      </button>
                    )}
                    <button
                      onClick={() =>
                        onUpdatePlayer(player.id, (p) => ({
                          ...p,
                          isTransferListed: !p.isTransferListed,
                          askingPrice: !p.isTransferListed ? askingPrice : p.askingPrice,
                        }))
                      }
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors min-h-[40px] ${
                        player.isTransferListed
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          : 'bg-slate-800/70 border-slate-700 text-slate-300'
                      }`}
                    >
                      {player.isTransferListed ? 'Transfer Listesinden Çıkar' : 'Transfer Listesine Koy'}
                    </button>
                    <button
                      onClick={() => onUpdatePlayer(player.id, (p) => ({ ...p, isLoanListed: !p.isLoanListed }))}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors min-h-[40px] ${
                        player.isLoanListed
                          ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                          : 'bg-slate-800/70 border-slate-700 text-slate-300'
                      }`}
                    >
                      {player.isLoanListed ? 'Kiralık Listesinden Çıkar' : 'Kiralık Listesine Koy'}
                    </button>
                    <button
                      onClick={() => {
                        setOfferWage(Math.round((player.annualWage * 1.05) / 10_000) * 10_000);
                        setOfferYears(Math.min(5, player.contractYears + 2));
                        setMode('RENEW');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 min-h-[40px]"
                    >
                      Sözleşme Yenile
                    </button>
                  </div>

                  {sellEligibility && !sellEligibility.ok && (
                    <div className="text-[11px] text-amber-300/90">{sellEligibility.reason}</div>
                  )}

                  <div className="pt-1">
                    <label className="block text-[11px] text-slate-400 mb-1">Antrenman Gelişim Odağı</label>
                    <select
                      value={player.trainingFocus}
                      onChange={(e) =>
                        onUpdatePlayer(player.id, (p) => ({
                          ...p,
                          trainingFocus: e.target.value as Player['trainingFocus'],
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#0B1528] border border-slate-700 text-xs text-white"
                    >
                      <option value="BALANCED">Dengeli Gelişim</option>
                      <option value="ATTACK">Hücum ve Bitiricilik</option>
                      <option value="DEFENSE">Savunma ve Müdahale</option>
                      <option value="PHYSICAL">Fizik, Hız ve Dayanıklılık</option>
                      <option value="TECHNICAL">Pas ve Dripling</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Seller Valuation Insight for External Players */}
              {!isOwnPlayer && externalValuation && externalValuation.tags.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#070E1C] border border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Tahmini Kulüp Talebi</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      ~{formatEuro(externalValuation.minAccept)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Faktörler: {externalValuation.tags.join(' · ')}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Buy or Loan Negotiation Form */}
          {(mode === 'BUY' || mode === 'LOAN') && !isOwnPlayer && (
            <div className="p-4 rounded-2xl bg-[#070E1C] border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-white">
                  {mode === 'BUY' ? 'Bonservis & Maaş Pazarlığı' : 'Kiralama Teklifi'}
                </h3>
                <span className="text-xs font-mono text-emerald-400">
                  Bütçe: {formatEuro(userClub.finances.transferBudget)}
                </span>
              </div>

              {willingness && (
                <div className="p-3 rounded-xl bg-[#0B1528] border border-slate-800 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Oyuncunun Katılma İsteği</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        willingness.willing ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      %{willingness.score}
                    </span>
                  </div>
                  <div className="text-slate-300">{willingness.reason}</div>
                </div>
              )}

              {mode === 'BUY' ? (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Bonservis Teklifi</span>
                    <span className="font-mono font-bold text-white tabular-nums">{formatEuroFull(offerFee)}</span>
                  </div>
                  <input
                    type="range"
                    min={Math.max(50_000, Math.round(player.marketValue * 0.5))}
                    max={Math.max(500_000, Math.round(player.marketValue * 1.8))}
                    step={50_000}
                    value={offerFee}
                    onChange={(e) => setOfferFee(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Kiralama Bedeli</span>
                      <span className="font-mono font-bold text-white tabular-nums">{formatEuroFull(loanFee)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(300_000, Math.round(player.marketValue * 0.25))}
                      step={25_000}
                      value={loanFee}
                      onChange={(e) => setLoanFee(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <label className="flex items-center gap-2 text-slate-300">
                      <input
                        type="checkbox"
                        checked={useOption}
                        onChange={(e) => setUseOption(e.target.checked)}
                        className="accent-emerald-500 w-4 h-4"
                      />
                      Satın Alma Opsiyonu Ekle ({formatEuro(optionFee)})
                    </label>
                  </div>
                  {useOption && (
                    <input
                      type="range"
                      min={Math.round(player.marketValue * 0.8)}
                      max={Math.round(player.marketValue * 1.6)}
                      step={50_000}
                      value={optionFee}
                      onChange={(e) => setOptionFee(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  )}
                </>
              )}

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Önerilen Yıllık Maaş</span>
                  <span className="font-mono font-bold text-white tabular-nums">{formatEuroFull(offerWage)}</span>
                </div>
                <input
                  type="range"
                  min={Math.max(25_000, Math.round((player.annualWage * 0.7) / 10_000) * 10_000)}
                  max={Math.max(250_000, Math.round((player.annualWage * 2.1) / 10_000) * 10_000)}
                  step={10_000}
                  value={offerWage}
                  onChange={(e) => setOfferWage(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              {mode === 'BUY' && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Sözleşme Süresi</span>
                    <span className="font-mono font-bold text-white">{offerYears} Yıl</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={offerYears}
                    onChange={(e) => setOfferYears(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => setMode('INFO')}
                  className="h-11 px-4 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                >
                  Vazgeç
                </button>
                <button
                  onClick={() => handleSendBuyOrLoan(mode)}
                  className="flex-1 h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs"
                >
                  {mode === 'BUY' ? 'Transfer Teklifi Gönder' : 'Kiralama Teklifi Gönder'}
                </button>
              </div>
            </div>
          )}

          {/* Renew Contract Form */}
          {mode === 'RENEW' && isOwnPlayer && (
            <div className="p-4 rounded-2xl bg-[#070E1C] border border-slate-800 space-y-4">
              <h3 className="font-display font-bold text-sm text-white">Sözleşme Yenileme Pazarlığı</h3>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Yeni Yıllık Maaş</span>
                  <span className="font-mono font-bold text-white tabular-nums">{formatEuroFull(offerWage)}</span>
                </div>
                <input
                  type="range"
                  min={Math.max(25_000, Math.round((player.annualWage * 0.8) / 10_000) * 10_000)}
                  max={Math.max(250_000, Math.round((player.annualWage * 2.0) / 10_000) * 10_000)}
                  step={10_000}
                  value={offerWage}
                  onChange={(e) => setOfferWage(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Sözleşme Süresi</span>
                  <span className="font-mono font-bold text-white">{offerYears} Yıl</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={offerYears}
                  onChange={(e) => setOfferYears(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setMode('INFO')}
                  className="h-11 px-4 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                >
                  İptal
                </button>
                <button
                  onClick={handleRenew}
                  className="flex-1 h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs"
                >
                  Sözleşme Teklif Et
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Bar for External Players */}
        {!isOwnPlayer && mode === 'INFO' && (
          <div className="p-4 border-t border-slate-800 bg-[#081022] flex items-center gap-2.5">
            {transferWin.open ? (
              <>
                <button
                  onClick={() => setMode('BUY')}
                  className="flex-1 h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs"
                >
                  Satın Alma Teklifi
                </button>
                <button
                  onClick={() => setMode('LOAN')}
                  className="flex-1 h-11 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-display font-bold text-xs"
                >
                  Kiralık Teklif
                </button>
              </>
            ) : (
              <div className="w-full text-center text-xs text-slate-400 py-1">{transferWin.label}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
