import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Search, TrendingUp } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { CareerState } from '../types/game';
import { formatEuro } from '../utils/storage';

interface MarketTransfersScreenProps {
  career: CareerState;
  onSelectPlayer: (playerId: string) => void;
  onAnalyzeClub: (clubId: string) => void;
}

export const MarketTransfersScreen: React.FC<MarketTransfersScreenProps> = ({
  career,
  onSelectPlayer,
  onAnalyzeClub,
}) => {
  const [scope, setScope] = useState<'AI_ONLY' | 'ALL' | 'USER'>('AI_ONLY');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'TRANSFER' | 'LOAN'>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'RECENT' | 'FEE_DESC' | 'OVR_DESC'>('RECENT');

  const stats = useMemo(() => {
    const aiDeals = career.transferHistory.filter(
      (t) => t.fromClubId !== career.userClubId && t.toClubId !== career.userClubId
    );
    const totalVolume = career.transferHistory.reduce((s, t) => s + t.fee, 0);
    const topDeal = [...career.transferHistory].sort((a, b) => b.fee - a.fee)[0] || null;
    return {
      totalCount: career.transferHistory.length,
      aiCount: aiDeals.length,
      totalVolume,
      topDeal,
    };
  }, [career.transferHistory, career.userClubId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = career.transferHistory.filter((tr) => {
      const isUserInvolved = tr.fromClubId === career.userClubId || tr.toClubId === career.userClubId;
      if (scope === 'AI_ONLY' && isUserInvolved) return false;
      if (scope === 'USER' && !isUserInvolved) return false;

      if (typeFilter === 'TRANSFER' && tr.type !== 'TRANSFER') return false;
      if (typeFilter === 'LOAN' && tr.type !== 'LOAN') return false;

      if (leagueFilter !== 'ALL') {
        const fromLeague = career.clubs[tr.fromClubId]?.leagueId;
        const toLeague = career.clubs[tr.toClubId]?.leagueId;
        if (fromLeague !== leagueFilter && toLeague !== leagueFilter) return false;
      }

      if (q) {
        const hay = `${tr.playerName} ${tr.fromClubName} ${tr.toClubName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'FEE_DESC') {
      sorted.sort((a, b) => b.fee - a.fee);
    } else if (sortBy === 'OVR_DESC') {
      sorted.sort((a, b) => b.playerOverall - a.playerOverall || b.fee - a.fee);
    }
    return sorted;
  }, [career.transferHistory, career.userClubId, career.clubs, scope, typeFilter, leagueFilter, query, sortBy]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Kulüpler Arası Transfer Piyasası</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          20 Avrupa liginde diğer kulüplerin kendi aralarında gerçekleştirdiği transferler ve kiralamalar
        </p>
      </div>

      {/* Market KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#0C172D] border border-slate-800/80">
          <div className="text-[11px] text-slate-400">Diğer Kulüp Transferleri</div>
          <div className="mt-1 font-mono font-bold text-xl text-emerald-400 tabular-nums">{stats.aiCount}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#0C172D] border border-slate-800/80">
          <div className="text-[11px] text-slate-400">Toplam Piyasa İşlemi</div>
          <div className="mt-1 font-mono font-bold text-xl text-white tabular-nums">{stats.totalCount}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#0C172D] border border-slate-800/80">
          <div className="text-[11px] text-slate-400">Toplam Bonservis Hacmi</div>
          <div className="mt-1 font-mono font-bold text-xl text-sky-400 tabular-nums">
            {formatEuro(stats.totalVolume)}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#0C172D] border border-slate-800/80">
          <div className="text-[11px] text-slate-400">Rekor Transfer</div>
          <div className="mt-1 font-display font-bold text-sm text-amber-300 truncate">
            {stats.topDeal ? `${stats.topDeal.playerName} (${formatEuro(stats.topDeal.fee)})` : '-'}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'AI_ONLY' as const, label: `Diğer Kulüpler (${stats.aiCount})` },
            { id: 'ALL' as const, label: `Tüm Transferler (${stats.totalCount})` },
            { id: 'USER' as const, label: 'Benim Transferlerim' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setScope(s.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                scope === s.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#070E1C] text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Oyuncu veya kulüp ara..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={leagueFilter}
            onChange={(e) => setLeagueFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white"
          >
            <option value="ALL">Tüm Ligler (20 Lig)</option>
            {Object.values(career.leagues).map((lg) => (
              <option key={lg.id} value={lg.id}>
                {lg.flag} {lg.country} — {lg.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'TRANSFER' | 'LOAN')}
            className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white"
          >
            <option value="ALL">Tür: Tümü</option>
            <option value="TRANSFER">Bonservisli Transfer</option>
            <option value="LOAN">Kiralık Anlaşma</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'RECENT' | 'FEE_DESC' | 'OVR_DESC')}
            className="h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white"
          >
            <option value="RECENT">Sırala: En Yeni</option>
            <option value="FEE_DESC">Sırala: En Yüksek Bedel</option>
            <option value="OVR_DESC">Sırala: En Yüksek Güç</option>
          </select>
        </div>
      </div>

      {/* Transfers List */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ArrowLeftRight className="w-8 h-8 text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-300">Bu kriterlerde transfer kaydı henüz yok</div>
            <div className="text-xs text-slate-500 max-w-md mx-auto">
              Transfer dönemi boyunca (1–7. haftalar) haftalar ilerledikçe diğer kulüplerin yaptığı tüm transferler burada anlık olarak listelenir.
            </div>
          </div>
        ) : (
          filtered.map((tr) => {
            const fromClub = career.clubs[tr.fromClubId];
            const toClub = career.clubs[tr.toClubId];
            const playerExists = Boolean(career.players[tr.playerId]);

            return (
              <div
                key={tr.id}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#11203D]/35 transition-colors"
              >
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      disabled={!playerExists}
                      onClick={() => playerExists && onSelectPlayer(tr.playerId)}
                      className="font-display font-bold text-sm text-white hover:text-emerald-300 transition-colors disabled:hover:text-white text-left"
                    >
                      {tr.playerName}
                    </button>
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-400 tabular-nums">
                      {tr.playerOverall} GÇ
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                        tr.type === 'LOAN'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {tr.type === 'LOAN' ? 'Kiralık' : 'Bonservis'}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {tr.season} · {tr.week}. Hafta
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-xs text-slate-300">
                    <button
                      onClick={() => fromClub && onAnalyzeClub(fromClub.id)}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                    >
                      {fromClub && <ClubCrest colors={fromClub.colors} shortName={fromClub.shortName} size={20} />}
                      <span className="truncate max-w-[150px]">{tr.fromClubName}</span>
                    </button>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <button
                      onClick={() => toClub && onAnalyzeClub(toClub.id)}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-semibold text-white"
                    >
                      {toClub && <ClubCrest colors={toClub.colors} shortName={toClub.shortName} size={20} />}
                      <span className="truncate max-w-[150px]">{tr.toClubName}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-right">
                    <div className="font-mono font-bold text-sm text-emerald-400 tabular-nums flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400/70" />
                      {tr.type === 'LOAN' ? `Kiralama (${formatEuro(tr.fee)})` : formatEuro(tr.fee)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
