import React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { CareerState } from '../types/game';
import { formatEuro, formatEuroFull } from '../utils/storage';

interface FinanceScreenProps {
  career: CareerState;
  onAdjustBudget: (transferDelta: number) => void;
}

export const FinanceScreen: React.FC<FinanceScreenProps> = ({ career, onAdjustBudget }) => {
  const club = career.clubs[career.userClubId];
  const fin = club.finances;
  const annualWages = club.playerIds.reduce((s, id) => s + (career.players[id]?.annualWage || 0), 0);

  const totalIncome = fin.seasonTicketIncome + fin.seasonSponsorIncome + fin.seasonTransferIncome + fin.seasonPrizeIncome;
  const totalExpense = fin.seasonWageExpense + fin.seasonTransferExpense;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Kulüp Finansı</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Gelir, gider, maaş yükümlülükleri ve transfer bütçesi yönetimi
        </p>
      </div>

      {/* Top 3 Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80">
          <div className="text-xs text-slate-400">Kulüp Kasası (Toplam Bakiye)</div>
          <div className="mt-1 font-mono font-bold text-2xl text-white tabular-nums">
            {formatEuroFull(fin.balance)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80">
          <div className="text-xs text-slate-400">Aktif Transfer Bütçesi</div>
          <div className="mt-1 font-mono font-bold text-2xl text-emerald-400 tabular-nums">
            {formatEuroFull(fin.transferBudget)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80">
          <div className="text-xs text-slate-400">Yıllık Maaş Gideri</div>
          <div className="mt-1 font-mono font-bold text-2xl text-amber-400 tabular-nums">
            {formatEuroFull(annualWages)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Yıllık bütçe limiti: {formatEuroFull(fin.wageBudget)}
          </div>
        </div>
      </div>

      {/* Transfer Budget Allocation Control */}
      <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-display font-bold text-sm text-white">Bütçe Dengeleme</div>
          <div className="text-xs text-slate-400">
            Kulüp kasasından transfer bütçesine ek kaynak aktar veya kasaya geri çek.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onAdjustBudget(-1_000_000)}
            disabled={fin.transferBudget < 1_000_000}
            className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-white"
          >
            -€1M Aktar
          </button>
          <button
            onClick={() => onAdjustBudget(1_000_000)}
            disabled={fin.balance < 2_000_000}
            className="h-10 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-bold text-slate-950"
          >
            +€1M Bütçe Ekle
          </button>
        </div>
      </div>

      {/* Season Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-emerald-400">Sezon Gelirleri</h2>
            <span className="font-mono font-bold text-sm text-white tabular-nums">{formatEuro(totalIncome)}</span>
          </div>
          <div className="space-y-2 text-xs">
            {[
              { label: 'Sponsorluk Gelirleri', val: fin.seasonSponsorIncome },
              { label: 'Maç Günü Bilet Gelirleri', val: fin.seasonTicketIncome },
              { label: 'Transfer Satış Gelirleri', val: fin.seasonTransferIncome },
              { label: 'Lig ve Avrupa Ödülleri', val: fin.seasonPrizeIncome },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-1.5 border-b border-slate-800/60 last:border-0">
                <span className="text-slate-300">{row.label}</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums">{formatEuroFull(row.val)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-rose-400">Sezon Giderleri</h2>
            <span className="font-mono font-bold text-sm text-white tabular-nums">{formatEuro(totalExpense)}</span>
          </div>
          <div className="space-y-2 text-xs">
            {[
              { label: 'Yıllık Futbolcu Maaş Ödemesi', val: fin.seasonWageExpense },
              { label: 'Transfer Harcamaları', val: fin.seasonTransferExpense },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-1.5 border-b border-slate-800/60 last:border-0">
                <span className="text-slate-300">{row.label}</span>
                <span className="font-mono font-bold text-rose-400 tabular-nums">{formatEuroFull(row.val)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Ledger */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-3">
        <h2 className="font-display font-bold text-sm text-white">Finansal Hareket Geçmişi</h2>
        <div className="divide-y divide-slate-800/60 max-h-72 overflow-y-auto">
          {career.financeLedger.map((tx) => (
            <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    tx.amount >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  {tx.amount >= 0 ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="text-white font-medium truncate">{tx.description}</div>
                  <div className="text-[11px] text-slate-400">
                    {tx.season} · {tx.week}. Hafta
                  </div>
                </div>
              </div>
              <div
                className={`font-mono font-bold tabular-nums shrink-0 ${
                  tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {tx.amount >= 0 ? '+' : ''}
                {formatEuroFull(tx.amount)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
