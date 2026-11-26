import React from 'react';
import { Award, Trophy } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { CareerState } from '../types/game';

interface ManagerProfileScreenProps {
  career: CareerState;
}

export const ManagerProfileScreen: React.FC<ManagerProfileScreenProps> = ({ career }) => {
  const mgr = career.manager;
  const club = career.clubs[career.userClubId];
  const winRate = mgr.matchesManaged > 0 ? Math.round((mgr.wins / mgr.matchesManaged) * 100) : 0;

  const repTitle =
    mgr.reputation >= 88
      ? 'Dünya Çapında Efsane'
      : mgr.reputation >= 75
        ? 'Elit Avrupa Menajeri'
        : mgr.reputation >= 60
          ? 'Deneyimli Teknik Direktör'
          : 'Yükselen Menajer';

  return (
    <div className="space-y-5">
      {/* Header Profile Card */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/manager_avatar_default_1795716741097.jpg"
            alt={mgr.name}
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-2xl object-cover border border-slate-700 shrink-0"
          />
          <div>
            <div className="text-xs text-emerald-400 font-semibold">{repTitle}</div>
            <h1 className="font-display text-2xl font-bold text-white">{mgr.name}</h1>
            <div className="text-xs text-slate-400 mt-0.5">
              {mgr.nationality} · {mgr.age} yaş · Aktif Kulüp: {club.name}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <ClubCrest colors={club.colors} shortName={club.shortName} size={44} />
          <div>
            <div className="text-xs text-slate-400">Menajer İtibarı</div>
            <div className="font-mono font-extrabold text-3xl text-emerald-400 tabular-nums">
              {mgr.reputation}
              <span className="text-sm text-slate-500 font-normal">/100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Reputation Bar */}
      <div className="p-4 rounded-2xl bg-[#0C172D] border border-slate-800/80 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 font-medium">Kariyer İtibar Seviyesi</span>
          <span className="font-mono font-bold text-emerald-400 tabular-nums">%{mgr.reputation}</span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400"
            style={{ width: `${mgr.reputation}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-400">
          Kazanılan maçlar, kupa zaferleri ve deplasman galibiyetleri itibarını artırır.
        </p>
      </div>

      {/* Career Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          { label: 'Maç', value: mgr.matchesManaged },
          { label: 'Galibiyet', value: mgr.wins },
          { label: 'Beraberlik', value: mgr.draws },
          { label: 'Mağlubiyet', value: mgr.losses },
          { label: 'Galibiyet %', value: `%${winRate}` },
        ].map((st) => (
          <div key={st.label} className="p-3.5 rounded-2xl bg-[#0C172D] border border-slate-800/80 text-center">
            <div className="text-[11px] text-slate-400">{st.label}</div>
            <div className="mt-1 font-mono font-bold text-xl text-white tabular-nums">{st.value}</div>
          </div>
        ))}
      </div>

      {/* Trophy Cabinet */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <h2 className="font-display font-bold text-sm text-white">Kupa Müzesi ({mgr.trophies.length})</h2>
        </div>
        {mgr.trophies.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Henüz kazanılmış bir kupa yok. Sezon şampiyonlukları ve Avrupa kupaları burada sergilenecek.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {mgr.trophies.map((t, i) => (
              <div
                key={`${t.season}_${i}`}
                className="p-3 rounded-xl bg-[#070E1C] border border-amber-500/30 flex items-center gap-3 text-xs"
              >
                <Award className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">{t.title}</div>
                  <div className="text-slate-400">
                    {t.clubName} · {t.season}-{String(t.season + 1).slice(2)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Season History */}
      <div className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 space-y-3">
        <h2 className="font-display font-bold text-sm text-white">Sezon Geçmişi</h2>
        {mgr.history.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            İlk sezon tamamlandığında sezon özeti burada yer alacak.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">Sezon</th>
                  <th className="py-2 px-2">Kulüp</th>
                  <th className="py-2 px-2 text-center">Sıra</th>
                  <th className="py-2 px-2 text-center">Puan</th>
                  <th className="py-2 pl-2">Avrupa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {mgr.history.map((h) => (
                  <tr key={`${h.season}_${h.clubId}`}>
                    <td className="py-2.5 pr-3 font-mono text-slate-300 tabular-nums">
                      {h.season}-{String(h.season + 1).slice(2)}
                    </td>
                    <td className="py-2.5 px-2 text-white font-medium">{h.clubName}</td>
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-emerald-400 tabular-nums">
                      {h.leaguePosition}.
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums text-white">{h.points}</td>
                    <td className="py-2.5 pl-2 text-slate-300">{h.europeanResult}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
