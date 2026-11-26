import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Users } from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { ClubSeed, LeagueSeed } from '../data/leaguesAndClubs';
import { REAL_PLAYERS_SEED } from '../data/realPlayers';
import { formatEuro } from '../utils/storage';

interface ClubSelectScreenProps {
  league: LeagueSeed;
  onBack: () => void;
  onSelectClub: (clubId: string) => void;
  isCreating: boolean;
}

export const ClubSelectScreen: React.FC<ClubSelectScreenProps> = ({
  league,
  onBack,
  onSelectClub,
  isCreating,
}) => {
  const [selectedClub, setSelectedClub] = useState<ClubSeed>(league.clubs[0]);

  const estimateBudget = (rep: number) =>
    Math.round(Math.pow(Math.max(1, rep - 52), 2.15) * (league.tier === 1 ? 52_000 : 24_000));

  const starPlayers = REAL_PLAYERS_SEED.filter((p) => p.clubId === selectedClub.id).slice(0, 5);

  return (
    <div className="min-h-screen bg-[#070E1C] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-20 h-14 bg-[#0B1528]/95 backdrop-blur-md border-b border-slate-800/80 px-4 flex items-center justify-between">
        <button
          onClick={onBack}
          className="h-10 px-3 rounded-xl hover:bg-slate-800/70 text-slate-300 flex items-center gap-2 text-sm font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Ligler</span>
        </button>
        <div className="font-display font-bold text-sm text-white truncate">
          {league.flag} {league.country} · {league.name}
        </div>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 pb-28 lg:pb-8">
        {/* 16 Clubs Grid */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {league.clubs.map((club) => {
            const active = selectedClub.id === club.id;
            return (
              <button
                key={club.id}
                onClick={() => setSelectedClub(club)}
                className={`p-3.5 rounded-2xl text-left flex items-center gap-3 transition-colors border ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                    : 'bg-[#0C172D] border-slate-800/80 hover:border-slate-700 text-slate-200'
                }`}
              >
                <ClubCrest colors={club.colors} shortName={club.shortName} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-sm truncate">{club.name}</div>
                  <div className="text-xs text-slate-400 tabular-nums">
                    Güç {club.reputation} · {formatEuro(estimateBudget(club.reputation))}
                  </div>
                </div>
                {active && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Selected Club Inspector */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl bg-[#0C172D] border border-slate-800/80 p-5 space-y-5">
            <div className="flex items-center gap-4">
              <ClubCrest colors={selectedClub.colors} shortName={selectedClub.shortName} size={60} />
              <div className="min-w-0">
                <div className="text-xs text-emerald-400 font-medium">
                  {league.flag} {league.name}
                </div>
                <h2 className="font-display text-2xl font-bold text-white truncate">{selectedClub.name}</h2>
                <div className="text-xs text-slate-400 mt-0.5">
                  {selectedClub.stadiumName} · {selectedClub.stadiumCapacity.toLocaleString('tr-TR')} kapasite
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/80">
                <div className="text-[11px] text-slate-400">Kulüp Gücü</div>
                <div className="mt-1 font-mono font-bold text-lg text-white tabular-nums">{selectedClub.reputation}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/80">
                <div className="text-[11px] text-slate-400">Transfer Bütçesi</div>
                <div className="mt-1 font-mono font-bold text-lg text-emerald-400 tabular-nums">
                  {formatEuro(estimateBudget(selectedClub.reputation))}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/80">
                <div className="text-[11px] text-slate-400">Kadro</div>
                <div className="mt-1 font-mono font-bold text-lg text-white tabular-nums">22 Oyuncu</div>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-2">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>Öne Çıkan Futbolcular</span>
              </div>
              {starPlayers.length > 0 ? (
                <div className="space-y-1.5">
                  {starPlayers.map((sp) => (
                    <div
                      key={`${sp.firstName}_${sp.lastName}`}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#070E1C] border border-slate-800/60 text-xs"
                    >
                      <span className="text-slate-200 font-medium">
                        {sp.firstName} {sp.lastName}
                      </span>
                      <span className="text-slate-400 font-mono tabular-nums">
                        {sp.position} · {sp.overall} GÇ
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800/60 text-xs text-slate-400">
                  Seçilen kulüp için ülke futbolu profiline uygun dengeli 22 kişilik kadro ve genç yetenekler oluşturulacak.
                </div>
              )}
            </div>

            <button
              onClick={() => onSelectClub(selectedClub.id)}
              disabled={isCreating}
              className="hidden lg:flex w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-display font-bold text-sm items-center justify-center transition-colors"
            >
              {isCreating ? 'Dünya Oluşturuluyor...' : `${selectedClub.name} ile Kariyere Başla`}
            </button>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Bottom CTA */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-[#070E1C] via-[#070E1C] to-transparent z-30">
        <button
          onClick={() => onSelectClub(selectedClub.id)}
          disabled={isCreating}
          className="w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-display font-bold text-sm flex items-center justify-center shadow-lg transition-colors"
        >
          {isCreating ? 'Dünya Oluşturuluyor...' : `${selectedClub.name} ile Başla`}
        </button>
      </div>
    </div>
  );
};
