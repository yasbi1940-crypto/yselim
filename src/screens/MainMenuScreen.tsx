import React, { useState } from 'react';
import { ChevronRight, FolderOpen, Play, Plus, Shield, Trash2, Trophy, UserPlus } from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SaveSlotSummary } from '../types/game';
import { formatDateTR } from '../utils/storage';

interface MainMenuScreenProps {
  saves: SaveSlotSummary[];
  onStartNewCareer: () => void;
  onContinueSave: (saveId: string) => void;
  onDeleteSave: (saveId: string) => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  saves,
  onStartNewCareer,
  onContinueSave,
  onDeleteSave,
}) => {
  const latestSave = saves[0] || null;
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-[#070E1C] text-slate-100 flex flex-col">
      {/* Compact Hero Stadium Backdrop */}
      <div className="relative w-full h-44 sm:h-60 overflow-hidden border-b border-slate-800/80">
        <img
          src="/src/assets/images/stadium_hero_banner_1795716741081.jpg"
          alt="Avrupa stadyumu gece atmosferi"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070E1C] via-[#070E1C]/70 to-[#070E1C]/40" />

        <div className="absolute inset-0 max-w-5xl mx-auto px-5 py-5 flex flex-col justify-between">
          <div className="flex justify-end">
            <PWAInstallButton compact />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 tracking-wide mb-1.5">
              <span>20 Avrupa Ligi</span>
              <span aria-hidden="true">·</span>
              <span>320 Kulüp</span>
              <span aria-hidden="true">·</span>
              <span>2D Canlı Maç Motoru</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              AVRUPA MENAJERİ
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              Kendi taktiğini kur, 2D kuş bakışı maçları yönet, transferleri planla ve Avrupa kupalarında zirveye çık.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content: Yeni Kariyer Açma & Kayıtlı Kariyerler */}
      <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-5 py-5 sm:py-7 space-y-5">
        {/* Quick Resume Banner if a save exists */}
        {latestSave && (
          <button
            onClick={() => onContinueSave(latestSave.saveId)}
            className="w-full p-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-left flex items-center justify-between transition-colors shadow-lg shadow-emerald-950/40"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-sans font-bold uppercase tracking-wider text-emerald-950/80">
                Son Kariyere Hemen Devam Et
              </div>
              <div className="text-base sm:text-lg truncate">
                {latestSave.clubName} · {latestSave.season}-{String(latestSave.season + 1).slice(2)} ({latestSave.currentWeek}. Hafta)
              </div>
            </div>
            <Play className="w-6 h-6 shrink-0 fill-current ml-3" />
          </button>
        )}

        {/* Dual First-Page Sections: Yeni Kariyer Aç + Kayıtlı Kariyerler */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Section 1: Yeni Kariyer Aç */}
          <section className="lg:col-span-5 rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-white">Yeni Kariyer Aç</h2>
                  <p className="text-xs text-slate-400">Sıfırdan yeni bir teknik direktörlük hikayesi başlat</p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-300 bg-[#081022] border border-slate-800/80 rounded-xl p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">1. Adım</span>
                  <span className="font-medium text-white">Menajer Adı, Uyruk & Yaş</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">2. Adım</span>
                  <span className="font-medium text-white">20 Avrupa Liginden Seçim</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">3. Adım</span>
                  <span className="font-medium text-white">Kulüp Seçimi ve 2026-27 Kadrosu</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={onStartNewCareer}
                className="w-full p-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-between transition-colors shadow-md shadow-emerald-950/30 min-h-[50px]"
              >
                <span className="flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  <span>Yeni Kariyer Başlat</span>
                </span>
                <ChevronRight className="w-5 h-5 shrink-0" />
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[#081022] border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">Avrupa Kupaları</div>
                  <div className="mt-0.5 font-display font-bold text-xs text-white">ŞL · AL · Konferans</div>
                </div>
                <div className="p-3 rounded-xl bg-[#081022] border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">Çevrimdışı Kayıt</div>
                  <div className="mt-0.5 font-display font-bold text-xs text-white">8 Kayıt Slotu</div>
                </div>
              </div>

              <div className="pt-1 flex justify-stretch">
                <div className="w-full [&>button]:w-full">
                  <PWAInstallButton />
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Kayıtlı Kariyerler */}
          <section className="lg:col-span-7 rounded-2xl bg-[#0C172D] border border-slate-800/80 p-4 sm:p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-white">Kayıtlı Kariyerler</h2>
                  <p className="text-xs text-slate-400">Cihazda saklanan kariyerlerinden birini yükle</p>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                {saves.length} / 8 kayıt
              </span>
            </div>

            {saves.length === 0 ? (
              <div className="flex-1 py-10 text-center space-y-2 bg-[#081022] border border-slate-800/70 rounded-xl flex flex-col items-center justify-center px-4">
                <Trophy className="w-8 h-8 text-slate-600" />
                <div className="text-sm font-medium text-slate-300">Henüz kayıtlı kariyer bulunmuyor</div>
                <div className="text-xs text-slate-500 max-w-xs">
                  Yeni Kariyer Aç bölümünden kulübünü seçtiğinde kariyerin otomatik olarak burada listelenir.
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {saves.map((s) => {
                  const isConfirming = confirmDeleteId === s.saveId;
                  return (
                    <div
                      key={s.saveId}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#081022] border border-slate-800/80 hover:border-emerald-500/40 transition-colors"
                    >
                      <button
                        onClick={() => onContinueSave(s.saveId)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-sm text-white truncate">{s.clubName}</span>
                          <span className="text-xs text-emerald-400 font-mono tabular-nums">
                            {s.season}-{String(s.season + 1).slice(2)} · {s.currentWeek}. Hafta
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                          <span>{s.managerName}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-slate-300">
                            <Shield className="w-3 h-3 text-emerald-400" />
                            {s.reputation}
                          </span>
                          <span>·</span>
                          <span className="truncate">{s.leagueName}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Son kayıt: {formatDateTR(s.updatedAt)}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0 justify-end">
                        <button
                          onClick={() => onContinueSave(s.saveId)}
                          className="h-9 px-3.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Devam Et</span>
                        </button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                onDeleteSave(s.saveId);
                                setConfirmDeleteId(null);
                              }}
                              className="h-9 px-2.5 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400 transition-colors"
                            >
                              Sil
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-9 px-2.5 rounded-lg bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 transition-colors"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(s.saveId)}
                            className="h-9 w-9 rounded-lg bg-slate-800/70 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 flex items-center justify-center transition-colors"
                            aria-label="Kaydı sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
