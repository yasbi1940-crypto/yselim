import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Compass, Filter, Search, Sparkles, Tag, X } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { canClubSellPlayer, isTransferWindowOpen, roundTransferFee, runTalentScout } from '../engine/careerEngine';
import { CareerState, Player, Position, ScoutDirective, ScoutFocusType, ScoutRecommendation } from '../types/game';
import { formatEuro, formatEuroFull } from '../utils/storage';

interface TransferCenterScreenProps {
  career: CareerState;
  onSelectPlayer: (playerId: string) => void;
  onRespondIncomingOffer: (offerId: string, action: 'ACCEPT' | 'REJECT' | 'COUNTER', counterFee?: number) => string;
  onOfferPlayerToClubs: (playerId: string, askingPrice?: number) => { offersCreated: number; message: string };
  onUpdatePlayer: (playerId: string, updater: (p: Player) => Player) => void;
}

export const TransferCenterScreen: React.FC<TransferCenterScreenProps> = ({
  career,
  onSelectPlayer,
  onRespondIncomingOffer,
  onOfferPlayerToClubs,
  onUpdatePlayer,
}) => {
  const userClub = career.clubs[career.userClubId];
  const transferWin = isTransferWindowOpen(career.currentWeek);

  const [tab, setTab] = useState<'SCOUT' | 'SCOUT_AGENT' | 'SELL' | 'INCOMING' | 'HISTORY'>('SCOUT');
  const [sellFilter, setSellFilter] = useState<'ALL' | 'LISTED'>('ALL');

  // Search & Filters
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [listFilter, setListFilter] = useState<'ALL' | 'BOTH_LISTED' | 'TRANSFER_LIST' | 'LOAN_LIST' | 'EXPIRING'>('ALL');
  const [ageFilter, setAgeFilter] = useState<'ALL' | 'U21' | 'PRIME' | 'VETERAN'>('ALL');
  const [budgetFilter, setBudgetFilter] = useState<'ALL' | 'AFFORDABLE' | '1M' | '5M' | '15M' | '40M'>('ALL');
  const [minOvr, setMinOvr] = useState(45);
  const [maxOvr, setMaxOvr] = useState(95);
  const [includeReserve, setIncludeReserve] = useState(true);
  const [sortBy, setSortBy] = useState<'OVR_DESC' | 'OVR_ASC' | 'VALUE_ASC' | 'VALUE_DESC' | 'POTENTIAL' | 'AGE_ASC'>('OVR_DESC');

  // Talent Scout (Yetenek Avcısı) state
  const [scoutCommand, setScoutCommand] = useState('');
  const [scoutPos, setScoutPos] = useState<Position | 'ALL'>('ALL');
  const [scoutFocus, setScoutFocus] = useState<ScoutFocusType>('BALANCED');
  const [scoutMaxAge, setScoutMaxAge] = useState<number | null>(null);
  const [scoutMaxBudget, setScoutMaxBudget] = useState<number | null>(null);
  const [scoutRegion, setScoutRegion] = useState<'ALL' | 'TR' | 'TOP5' | 'EMERGING'>('ALL');
  const [scoutReport, setScoutReport] = useState<{
    interpretedLabel: string;
    recommendations: ScoutRecommendation[];
  } | null>(null);

  const [offerMessage, setOfferMessage] = useState<string | null>(null);
  const [counterDrafts, setCounterDrafts] = useState<Record<string, number>>({});

  // Build player -> club map quickly
  const playerClubMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const club of Object.values(career.clubs)) {
      for (const pid of club.playerIds) {
        map[pid] = club.id;
      }
    }
    return map;
  }, [career.clubs]);

  const { scoutResults, totalMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Object.values(career.players).filter((p) => {
      const cid = playerClubMap[p.id];
      if (!cid || cid === career.userClubId) return false;
      const club = career.clubs[cid];
      if (!club) return false;
      if (!includeReserve && club.isReserveTier) return false;
      if (p.overall < minOvr || p.overall > maxOvr) return false;
      if (posFilter !== 'ALL' && p.position !== posFilter) return false;
      if (leagueFilter !== 'ALL' && club.leagueId !== leagueFilter) return false;

      if (listFilter === 'BOTH_LISTED' && !p.isTransferListed && !p.isLoanListed) return false;
      if (listFilter === 'TRANSFER_LIST' && !p.isTransferListed) return false;
      if (listFilter === 'LOAN_LIST' && !p.isLoanListed) return false;
      if (listFilter === 'EXPIRING' && p.contractYears > 1) return false;

      if (ageFilter === 'U21' && p.age > 21) return false;
      if (ageFilter === 'PRIME' && (p.age < 22 || p.age > 28)) return false;
      if (ageFilter === 'VETERAN' && p.age < 29) return false;

      if (budgetFilter === 'AFFORDABLE' && p.marketValue > userClub.finances.transferBudget) return false;
      if (budgetFilter === '1M' && p.marketValue > 1_000_000) return false;
      if (budgetFilter === '5M' && p.marketValue > 5_000_000) return false;
      if (budgetFilter === '15M' && p.marketValue > 15_000_000) return false;
      if (budgetFilter === '40M' && p.marketValue > 40_000_000) return false;

      if (q) {
        const full = `${p.firstName} ${p.lastName} ${club.name} ${p.nationality}`.toLowerCase();
        if (!full.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'OVR_ASC') return a.overall - b.overall;
      if (sortBy === 'VALUE_ASC') return a.marketValue - b.marketValue;
      if (sortBy === 'VALUE_DESC') return b.marketValue - a.marketValue;
      if (sortBy === 'POTENTIAL') return b.potential - a.potential || b.overall - a.overall;
      if (sortBy === 'AGE_ASC') return a.age - b.age || b.overall - a.overall;
      return b.overall - a.overall;
    });

    return { scoutResults: list.slice(0, 80), totalMatches: list.length };
  }, [
    career.players,
    career.clubs,
    career.userClubId,
    playerClubMap,
    query,
    posFilter,
    leagueFilter,
    listFilter,
    ageFilter,
    budgetFilter,
    minOvr,
    maxOvr,
    includeReserve,
    sortBy,
    userClub.finances.transferBudget,
  ]);

  const handleResetFilters = () => {
    setQuery('');
    setPosFilter('ALL');
    setLeagueFilter('ALL');
    setListFilter('ALL');
    setAgeFilter('ALL');
    setBudgetFilter('ALL');
    setMinOvr(45);
    setMaxOvr(95);
    setIncludeReserve(true);
    setSortBy('OVR_DESC');
  };

  const handleRunScout = (overrideCmd?: string) => {
    const cmdText = overrideCmd !== undefined ? overrideCmd : scoutCommand;
    if (overrideCmd !== undefined) {
      setScoutCommand(overrideCmd);
    }
    const directive: ScoutDirective = {
      commandText: cmdText,
      position: scoutPos,
      focus: scoutFocus,
      maxAge: scoutMaxAge ?? undefined,
      maxBudget: scoutMaxBudget,
      regionFilter: scoutRegion,
    };
    const res = runTalentScout(career, directive);
    setScoutReport(res);
  };

  const ownSellList = useMemo(() => {
    return userClub.playerIds
      .map((id) => career.players[id])
      .filter(Boolean)
      .filter((p) => (sellFilter === 'LISTED' ? p.isTransferListed || p.isLoanListed : true))
      .sort((a, b) => {
        const aListed = a.isTransferListed || a.isLoanListed ? 1 : 0;
        const bListed = b.isTransferListed || b.isLoanListed ? 1 : 0;
        if (bListed !== aListed) return bListed - aListed;
        return b.marketValue - a.marketValue;
      });
  }, [userClub.playerIds, career.players, sellFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Transfer Merkezi</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {transferWin.label} · Transfer Bütçesi:{' '}
            <span className="font-mono font-bold text-emerald-400 tabular-nums">
              {formatEuro(userClub.finances.transferBudget)}
            </span>
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setTab('SCOUT')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap min-h-[40px] ${
            tab === 'SCOUT' ? 'bg-emerald-500 text-slate-950' : 'bg-[#0C172D] text-slate-300 border border-slate-800'
          }`}
        >
          Oyuncu Ara
        </button>
        <button
          onClick={() => {
            setTab('SCOUT_AGENT');
            if (!scoutReport) {
              handleRunScout('Bütçeme uygun yüksek potansiyelli genç oyuncu bul');
            }
          }}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap min-h-[40px] flex items-center gap-1.5 ${
            tab === 'SCOUT_AGENT'
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-[#0C172D] text-emerald-300 border border-emerald-500/30'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          Yetenek Avcısı
        </button>
        <button
          onClick={() => setTab('SELL')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap min-h-[40px] ${
            tab === 'SELL' ? 'bg-emerald-500 text-slate-950' : 'bg-[#0C172D] text-slate-300 border border-slate-800'
          }`}
        >
          Kadro Satış ({userClub.playerIds.length})
        </button>
        <button
          onClick={() => setTab('INCOMING')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap min-h-[40px] ${
            tab === 'INCOMING' ? 'bg-emerald-500 text-slate-950' : 'bg-[#0C172D] text-slate-300 border border-slate-800'
          }`}
        >
          Gelen Teklifler ({career.incomingOffers.length})
        </button>
        <button
          onClick={() => setTab('HISTORY')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap min-h-[40px] ${
            tab === 'HISTORY' ? 'bg-emerald-500 text-slate-950' : 'bg-[#0C172D] text-slate-300 border border-slate-800'
          }`}
        >
          Son Transferler ({career.transferHistory.length})
        </button>
      </div>

      {offerMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-center justify-between">
          <span>{offerMessage}</span>
          <button onClick={() => setOfferMessage(null)} className="text-slate-400 hover:text-white ml-2">
            Kapat
          </button>
        </div>
      )}

      {tab === 'SCOUT' && (
        <div className="space-y-4">
          {/* Comprehensive Search & Filters */}
          <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Filter className="w-3.5 h-3.5 text-emerald-400" />
                Detaylı Oyuncu Filtreleri
              </div>
              <button
                onClick={handleResetFilters}
                className="text-[11px] text-emerald-400 hover:underline font-medium"
              >
                Filtreleri Sıfırla
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative sm:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="İsim, kulüp veya uyruk ara..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value as Position | 'ALL')}
                className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white"
              >
                <option value="ALL">Tüm Mevkiler</option>
                {(['KL', 'STP', 'SLB', 'SĞB', 'MDO', 'MO', 'MOO', 'SLK', 'SĞK', 'SNT'] as Position[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>

              <select
                value={leagueFilter}
                onChange={(e) => setLeagueFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white"
              >
                <option value="ALL">Tüm Ligler (20)</option>
                {Object.values(career.leagues).map((lg) => (
                  <option key={lg.id} value={lg.id}>
                    {lg.flag} {lg.country} · {lg.name}
                  </option>
                ))}
              </select>

              <select
                value={listFilter}
                onChange={(e) => setListFilter(e.target.value as typeof listFilter)}
                className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white"
              >
                <option value="ALL">Liste Durumu: Tümü</option>
                <option value="BOTH_LISTED">Transfer veya Kiralık Listesi</option>
                <option value="TRANSFER_LIST">Yalnızca Transfer Listesi</option>
                <option value="LOAN_LIST">Yalnızca Kiralık Listesi</option>
                <option value="EXPIRING">Sözleşmesinin Son Yılı</option>
              </select>

              <select
                value={ageFilter}
                onChange={(e) => setAgeFilter(e.target.value as typeof ageFilter)}
                className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white"
              >
                <option value="ALL">Yaş Grubu: Tümü</option>
                <option value="U21">Genç Yetenek (21 ve altı)</option>
                <option value="PRIME">İdeal Yaş (22 - 28)</option>
                <option value="VETERAN">Tecrübeli (29 ve üzeri)</option>
              </select>

              <select
                value={budgetFilter}
                onChange={(e) => setBudgetFilter(e.target.value as typeof budgetFilter)}
                className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white"
              >
                <option value="ALL">Piyasa Değeri: Tümü</option>
                <option value="AFFORDABLE">Bütçeme Uygun ({formatEuro(userClub.finances.transferBudget)})</option>
                <option value="1M">€1M ve Altı (Ekonomik)</option>
                <option value="5M">€5M ve Altı</option>
                <option value="15M">€15M ve Altı</option>
                <option value="40M">€40M ve Altı</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-white"
              >
                <option value="OVR_DESC">Sırala: Güç (Yüksekten)</option>
                <option value="OVR_ASC">Sırala: Güç (Düşükten)</option>
                <option value="VALUE_ASC">Sırala: En Ucuz Değer</option>
                <option value="VALUE_DESC">Sırala: En Yüksek Değer</option>
                <option value="POTENTIAL">Sırala: En Yüksek Potansiyel</option>
                <option value="AGE_ASC">Sırala: Yaş (Gençten)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="flex items-center justify-between gap-2 px-3 h-10 rounded-xl bg-[#070E1C] border border-slate-800 text-xs">
                <span className="text-slate-400 shrink-0">Min Güç: <strong className="text-white">{minOvr}</strong></span>
                <input
                  type="range"
                  min={45}
                  max={92}
                  value={minOvr}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMinOvr(v);
                    if (v > maxOvr) setMaxOvr(v);
                  }}
                  className="w-28 accent-emerald-500"
                />
              </div>

              <div className="flex items-center justify-between gap-2 px-3 h-10 rounded-xl bg-[#070E1C] border border-slate-800 text-xs">
                <span className="text-slate-400 shrink-0">Maks Güç: <strong className="text-white">{maxOvr}</strong></span>
                <input
                  type="range"
                  min={45}
                  max={95}
                  value={maxOvr}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMaxOvr(v);
                    if (v < minOvr) setMinOvr(v);
                  }}
                  className="w-28 accent-emerald-500"
                />
              </div>

              <label className="flex items-center gap-2 px-3 h-10 rounded-xl bg-[#070E1C] border border-slate-800 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeReserve}
                  onChange={(e) => setIncludeReserve(e.target.checked)}
                  className="accent-emerald-500 w-4 h-4"
                />
                Alt lig / rezerv kulüpleri de göster
              </label>
            </div>

            <div className="text-[11px] text-slate-400 tabular-nums">
              {totalMatches} futbolcu bulundu {totalMatches > 80 ? '(ilk 80 sonuç listeleniyor)' : ''}
            </div>
          </div>

          {/* Results */}
          <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
            {scoutResults.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Arama kriterlerine uygun futbolcu bulunamadı.
              </div>
            ) : (
              scoutResults.map((p) => {
                const club = career.clubs[playerClubMap[p.id]];
                return (
                  <button
                    key={p.id}
                    onClick={() => onSelectPlayer(p.id)}
                    className="w-full p-3.5 hover:bg-[#11203D]/70 flex items-center justify-between gap-3 text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar playerId={p.id} shirtNumber={p.shirtNumber} colors={club?.colors} size={44} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm text-white truncate">
                            {p.firstName} {p.lastName}
                          </span>
                          {p.isTransferListed && (
                            <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded">
                              Satılık
                            </span>
                          )}
                          {p.isLoanListed && (
                            <span className="text-[10px] font-semibold text-sky-300 bg-sky-500/15 px-1.5 py-0.5 rounded">
                              Kiralık
                            </span>
                          )}
                          {p.contractYears <= 1 && (
                            <span className="text-[10px] font-semibold text-rose-300 bg-rose-500/15 px-1.5 py-0.5 rounded">
                              Son Yıl
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5 truncate">
                          {club && <ClubCrest colors={club.colors} shortName={club.shortName} size={16} />}
                          <span className="truncate">{club?.name}</span>
                          <span>·</span>
                          <span className="text-emerald-400 font-semibold">{p.position}</span>
                          <span>·</span>
                          <span>{p.age} yaş</span>
                          <span>·</span>
                          <span className="text-slate-400">{formatEuro(p.annualWage)}/yıl</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-sm text-white tabular-nums">
                        {p.overall} <span className="text-xs text-slate-500 font-normal">/{p.potential}</span>
                      </div>
                      <div className="font-mono text-xs text-emerald-400 tabular-nums">
                        {formatEuro(p.marketValue)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'SCOUT_AGENT' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#0C172D] border border-emerald-500/30 space-y-3.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-bold text-sm text-white">Yetenek Avcısı (Scout Ekibi)</h2>
                <p className="text-[11px] text-slate-400">
                  Komut yazın veya kriter seçin; avcınız tüm Avrupa'dan kulübünüze en uygun adayları raporlasın.
                </p>
              </div>
            </div>

            {/* Natural Command Input */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={scoutCommand}
                onChange={(e) => setScoutCommand(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRunScout();
                }}
                placeholder="Komut verin (örn: 21 yaş altı bütçeme uygun hızlı forvet bul)..."
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
              <button
                onClick={() => handleRunScout()}
                className="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5 shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                Avcıyı Gönder
              </button>
            </div>

            {/* Quick Command Chips */}
            <div className="flex flex-wrap gap-1.5">
              {[
                '21 yaş altı yüksek potansiyelli genç yetenek bul',
                'Bütçeme uygun ucuz fırsat transferi bul',
                'Sözleşmesi biten ilk 11 oyuncusu öner',
                'Kiralık veya satılık hızlı kanat oyuncusu',
                'Süper Lig için tecrübeli stoper öner',
              ].map((preset) => (
                <button
                  key={preset}
                  onClick={() => handleRunScout(preset)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#070E1C] hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Structured Scout Directive Options */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
              <select
                value={scoutPos}
                onChange={(e) => setScoutPos(e.target.value as Position | 'ALL')}
                className="h-9 px-2.5 rounded-xl bg-[#070E1C] border border-slate-800 text-[11px] text-white"
              >
                <option value="ALL">Mevki (Otomatik)</option>
                {(['KL', 'STP', 'SLB', 'SĞB', 'MDO', 'MO', 'MOO', 'SLK', 'SĞK', 'SNT'] as Position[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>

              <select
                value={scoutFocus}
                onChange={(e) => setScoutFocus(e.target.value as ScoutFocusType)}
                className="h-9 px-2.5 rounded-xl bg-[#070E1C] border border-slate-800 text-[11px] text-white"
              >
                <option value="BALANCED">Odak (Otomatik)</option>
                <option value="POTENTIAL">Yüksek Potansiyel</option>
                <option value="PACE_PHYSICAL">Hız & Fizik</option>
                <option value="ATTACK_FINISHING">Bitiricilik & Hücum</option>
                <option value="PLAYMAKER">Pas & Oyun Kurucu</option>
                <option value="DEFENSE">Savunma Gücü</option>
                <option value="BARGAIN">Fiyat / Performans</option>
              </select>

              <select
                value={scoutMaxAge ?? ''}
                onChange={(e) => setScoutMaxAge(e.target.value ? Number(e.target.value) : null)}
                className="h-9 px-2.5 rounded-xl bg-[#070E1C] border border-slate-800 text-[11px] text-white"
              >
                <option value="">Yaş Limiti Yok</option>
                <option value="19">19 Yaş ve Altı</option>
                <option value="21">21 Yaş ve Altı</option>
                <option value="24">24 Yaş ve Altı</option>
                <option value="28">28 Yaş ve Altı</option>
              </select>

              <select
                value={scoutMaxBudget ?? ''}
                onChange={(e) => setScoutMaxBudget(e.target.value ? Number(e.target.value) : null)}
                className="h-9 px-2.5 rounded-xl bg-[#070E1C] border border-slate-800 text-[11px] text-white"
              >
                <option value="">Bütçe Limiti Yok</option>
                <option value="-1">Kulüp Bütçem ({formatEuro(userClub.finances.transferBudget)})</option>
                <option value="1000000">Maks €1M</option>
                <option value="5000000">Maks €5M</option>
                <option value="15000000">Maks €15M</option>
                <option value="35000000">Maks €35M</option>
              </select>

              <select
                value={scoutRegion}
                onChange={(e) => setScoutRegion(e.target.value as typeof scoutRegion)}
                className="h-9 px-2.5 rounded-xl bg-[#070E1C] border border-slate-800 text-[11px] text-white col-span-2 sm:col-span-1"
              >
                <option value="ALL">Bölge: Tüm Avrupa</option>
                <option value="TR">Türkiye Ligleri</option>
                <option value="TOP5">5 Büyük Lig</option>
                <option value="EMERGING">Yükselen Ligler</option>
              </select>
            </div>
          </div>

          {scoutReport && (
            <div className="space-y-2.5">
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-emerald-400">Avcı Yorumu:</strong> {scoutReport.interpretedLabel}
                </span>
                <span className="font-mono text-[11px] text-emerald-300">
                  {scoutReport.recommendations.length} öneri
                </span>
              </div>

              <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
                {scoutReport.recommendations.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Verilen komuta uygun oyuncu bulunamadı. Bütçe veya yaş kriterlerini esnetmeyi deneyin.
                  </div>
                ) : (
                  scoutReport.recommendations.map((rec) => {
                    const p = career.players[rec.playerId];
                    const club = career.clubs[rec.clubId];
                    const league = club ? career.leagues[club.leagueId] : null;
                    if (!p || !club) return null;

                    return (
                      <button
                        key={p.id}
                        onClick={() => onSelectPlayer(p.id)}
                        className="w-full p-3.5 hover:bg-[#11203D]/70 flex items-center justify-between gap-3 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <PlayerAvatar playerId={p.id} shirtNumber={p.shirtNumber} colors={club.colors} size={46} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm text-white truncate">
                                {p.firstName} {p.lastName}
                              </span>
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                %{rec.matchScore} Uyum
                              </span>
                              <span className="text-[10px] font-mono text-sky-300">
                                İstek: %{rec.willingScore}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5 truncate">
                              <ClubCrest colors={club.colors} shortName={club.shortName} size={15} />
                              <span className="truncate">{league?.flag} {club.name}</span>
                              <span>·</span>
                              <span className="text-emerald-400 font-semibold">{p.position}</span>
                              <span>·</span>
                              <span>{formatEuro(p.annualWage)}/yıl</span>
                            </div>
                            <div className="text-[11px] text-slate-300 mt-1 truncate">{rec.reasonSummary}</div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-sm text-white tabular-nums">
                            {p.overall} <span className="text-xs text-slate-500 font-normal">/{p.potential}</span>
                          </div>
                          <div className="font-mono text-xs text-amber-300 tabular-nums">
                            ~{formatEuro(rec.estimatedFee)}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'SELL' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-[#0C172D] border border-slate-800/80">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSellFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  sellFilter === 'ALL' ? 'bg-emerald-500 text-slate-950' : 'bg-[#070E1C] text-slate-300'
                }`}
              >
                Tüm Kadro ({userClub.playerIds.length})
              </button>
              <button
                onClick={() => setSellFilter('LISTED')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  sellFilter === 'LISTED' ? 'bg-amber-500 text-slate-950' : 'bg-[#070E1C] text-slate-300'
                }`}
              >
                Listedekiler
              </button>
            </div>
            <div className="text-[11px] text-slate-400">
              Pazarlık ve istenen bonservis ayarı için oyuncunun üzerine dokunun
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
            {ownSellList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Satış veya kiralık listesinde oyuncu bulunmuyor.
              </div>
            ) : (
              ownSellList.map((p) => {
                const sellCheck = canClubSellPlayer(userClub, p, career.players);
                const asking = p.askingPrice ?? p.marketValue;
                return (
                  <div
                    key={p.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#11203D]/40 transition-colors"
                  >
                    <button
                      onClick={() => onSelectPlayer(p.id)}
                      className="flex items-center gap-3 min-w-0 text-left flex-1"
                    >
                      <PlayerAvatar playerId={p.id} shirtNumber={p.shirtNumber} colors={userClub.colors} size={44} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-white truncate">
                            {p.firstName} {p.lastName}
                          </span>
                          {p.isTransferListed && (
                            <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded">
                              Satılık
                            </span>
                          )}
                          {p.isLoanListed && (
                            <span className="text-[10px] font-semibold text-sky-300 bg-sky-500/15 px-1.5 py-0.5 rounded">
                              Kiralık
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          <span className="text-emerald-400 font-semibold">{p.position}</span> · {p.overall} GÇ ·{' '}
                          {p.age} yaş · {p.contractYears} yıl sözleşme
                        </div>
                        <div className="text-[11px] font-mono text-slate-300 mt-0.5 tabular-nums">
                          Piyasa: <span className="text-emerald-400 font-bold">{formatEuro(p.marketValue)}</span>
                          {p.isTransferListed && (
                            <span className="text-slate-400"> · Talep: {formatEuro(asking)}</span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() =>
                          onUpdatePlayer(p.id, (pl) => ({
                            ...pl,
                            isTransferListed: !pl.isTransferListed,
                            askingPrice: !pl.isTransferListed ? pl.marketValue : pl.askingPrice,
                          }))
                        }
                        className={`h-9 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          p.isTransferListed
                            ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                            : 'bg-[#070E1C] border-slate-700 text-slate-300'
                        }`}
                      >
                        <Tag className="w-3.5 h-3.5 inline mr-1" />
                        {p.isTransferListed ? 'Listeden Al' : 'Listeye Koy'}
                      </button>

                      {transferWin.open && (
                        <button
                          disabled={!sellCheck.ok}
                          onClick={() => {
                            const res = onOfferPlayerToClubs(p.id, asking);
                            setOfferMessage(res.message);
                            if (res.offersCreated > 0) setTab('INCOMING');
                          }}
                          className="h-9 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
                        >
                          Teklif Al
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'INCOMING' && (
        <div className="space-y-3">
          {career.incomingOffers.length === 0 ? (
            <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-10 text-center space-y-2">
              <ArrowLeftRight className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">Gelen transfer teklifi yok</div>
              <div className="text-xs text-slate-500">
                Satmak istediğiniz oyuncuları Kadro Satış sekmesinden listeleyip doğrudan kulüplere önerebilirsiniz.
              </div>
            </div>
          ) : (
            career.incomingOffers.map((off) => {
              const p = career.players[off.playerId];
              const buyer = career.clubs[off.fromClubId];
              if (!p || !buyer) return null;
              const buyerLeague = career.leagues[buyer.leagueId];
              const diffPct = Math.round(((off.fee - p.marketValue) / Math.max(1, p.marketValue)) * 100);
              const counterStep = off.fee >= 10_000_000 ? 250_000 : 50_000;
              const counterVal =
                counterDrafts[off.id] ?? roundTransferFee(off.fee * (off.type === 'LOAN' ? 1.2 : 1.12));

              return (
                <div
                  key={off.id}
                  className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest colors={buyer.colors} shortName={buyer.shortName} size={42} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-sm text-white truncate">
                            {buyer.name}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {buyerLeague?.flag} {buyer.reputation} İtibar
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              off.type === 'LOAN'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {off.type === 'LOAN' ? 'Kiralık Teklifi' : 'Bonservis Teklifi'}
                          </span>
                        </div>
                        <button
                          onClick={() => onSelectPlayer(p.id)}
                          className="text-xs font-semibold text-emerald-300 hover:underline mt-0.5 block text-left"
                        >
                          {p.firstName} {p.lastName} ({p.position} · {p.overall} GÇ · {p.age} yaş · {p.contractYears} yıl)
                        </button>
                        <div className="text-xs text-slate-300 mt-1 tabular-nums">
                          Teklif:{' '}
                          <span className="font-mono font-bold text-emerald-400">{formatEuroFull(off.fee)}</span>
                          {' · '}Piyasa Değeri: <span className="font-mono">{formatEuro(p.marketValue)}</span>
                          {off.type === 'BUY' && (
                            <span
                              className={`ml-1.5 font-mono font-semibold ${
                                diffPct >= 0 ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              ({diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`})
                            </span>
                          )}
                          {off.type === 'LOAN' && off.optionToBuyFee && (
                            <span className="text-sky-300 ml-1.5">
                              · Opsiyon: {formatEuro(off.optionToBuyFee)}
                            </span>
                          )}
                        </div>
                        {(off.negotiationRound ?? 0) > 0 && (
                          <div className="text-[11px] text-sky-300 mt-0.5">{off.message}</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => setOfferMessage(onRespondIncomingOffer(off.id, 'ACCEPT'))}
                      className="h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      Kabul Et
                    </button>
                    <button
                      onClick={() => setOfferMessage(onRespondIncomingOffer(off.id, 'REJECT'))}
                      className="h-10 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-xs flex items-center gap-1.5"
                    >
                      <X className="w-4 h-4" />
                      Reddet
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                      <button
                        onClick={() =>
                          setCounterDrafts((d) => ({ ...d, [off.id]: roundTransferFee(off.fee * 1.1) }))
                        }
                        className="h-10 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-mono"
                      >
                        +%10
                      </button>
                      <button
                        onClick={() =>
                          setCounterDrafts((d) => ({ ...d, [off.id]: roundTransferFee(off.fee * 1.2) }))
                        }
                        className="h-10 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-mono"
                      >
                        +%20
                      </button>
                      <input
                        type="number"
                        step={counterStep}
                        value={counterVal}
                        onChange={(e) =>
                          setCounterDrafts((d) => ({ ...d, [off.id]: Number(e.target.value) }))
                        }
                        className="w-32 h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs font-mono text-white"
                      />
                      <button
                        onClick={() => setOfferMessage(onRespondIncomingOffer(off.id, 'COUNTER', counterVal))}
                        className="h-10 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-semibold"
                      >
                        Karşı Teklif
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'HISTORY' && (
        <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70">
          {career.transferHistory.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">Henüz transfer kaydı bulunmuyor.</div>
          ) : (
            career.transferHistory.map((tr) => (
              <div key={tr.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {tr.playerName} <span className="font-mono text-slate-400">({tr.playerOverall} GÇ)</span>
                  </div>
                  <div className="text-slate-400 truncate">
                    {tr.fromClubName} → {tr.toClubName} · {tr.season} ({tr.week}. Hafta)
                  </div>
                </div>
                <div className="font-mono font-bold text-emerald-400 tabular-nums shrink-0">
                  {tr.type === 'LOAN' ? 'Kiralık' : formatEuro(tr.fee)}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
