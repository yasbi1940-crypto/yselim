import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Check,
  Crosshair,
  Globe,
  Home,
  LayoutGrid,
  LogOut,
  Save,
  Shield,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { CareerState, ScreenId } from '../types/game';
import { formatEuro } from '../utils/storage';
import { ClubCrest } from './ClubCrest';
import { PWAInstallButton } from './PWAInstallButton';

interface NavigationShellProps {
  career: CareerState;
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  onExitToMainMenu: () => void;
  onManualSave: () => void;
  muted: boolean;
  onToggleMute: () => void;
  children: React.ReactNode;
}

const SIDEBAR_ITEMS: { id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'CLUB_HOME', label: 'Kulüp Ana Ekranı', icon: Home },
  { id: 'SQUAD', label: 'Kadro', icon: Users },
  { id: 'TACTICS', label: 'Taktikler', icon: LayoutGrid },
  { id: 'OPPONENT_ANALYSIS', label: 'Rakip Analizi', icon: Crosshair },
  { id: 'TRANSFERS', label: 'Transfer Merkezi', icon: ArrowLeftRight },
  { id: 'MARKET_TRANSFERS', label: 'Kulüp Transferleri', icon: TrendingUp },
  { id: 'LEAGUE_TABLE', label: 'Lig Sıralamaları', icon: Trophy },
  { id: 'FIXTURES', label: 'Fikstür', icon: Calendar },
  { id: 'EUROPEAN_CUPS', label: 'Avrupa Kupaları', icon: Globe },
  { id: 'FINANCE', label: 'Finans', icon: Wallet },
  { id: 'MANAGER_PROFILE', label: 'Teknik Direktör', icon: UserCheck },
];

const MOBILE_TABS: { id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'CLUB_HOME', label: 'Kulüp', icon: Home },
  { id: 'SQUAD', label: 'Kadro', icon: Users },
  { id: 'TACTICS', label: 'Taktik', icon: LayoutGrid },
  { id: 'TRANSFERS', label: 'Transfer', icon: ArrowLeftRight },
  { id: 'LEAGUE_TABLE', label: 'Ligler', icon: Trophy },
];

export const NavigationShell: React.FC<NavigationShellProps> = ({
  career,
  activeScreen,
  onNavigate,
  onExitToMainMenu,
  onManualSave,
  muted,
  onToggleMute,
  children,
}) => {
  const club = career.clubs[career.userClubId];
  const league = career.leagues[club.leagueId];
  const incomingCount = career.incomingOffers.length;
  const [justSaved, setJustSaved] = useState(false);

  const handleSaveClick = () => {
    onManualSave();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2200);
  };

  return (
    <div className="min-h-screen bg-[#070E1C] text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0B1528] border-r border-slate-800/80 z-30">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center gap-3">
          <ClubCrest colors={club.colors} shortName={club.shortName} size={38} />
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-white truncate">{club.name}</div>
            <div className="text-xs text-slate-400 truncate">
              {league.flag} {league.name}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.id === 'TRANSFERS' && incomingCount > 0 && (
                  <span className="text-xs font-mono font-bold text-emerald-400 tabular-nums">{incomingCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Transfer Bütçesi</span>
            <span className="font-mono font-bold text-emerald-400 tabular-nums">
              {formatEuro(club.finances.transferBudget)}
            </span>
          </div>

          <button
            onClick={handleSaveClick}
            className={`w-full h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              justSaved
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300'
            }`}
          >
            {justSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{justSaved ? 'Kariyer Kaydedildi' : 'Kariyeri Kaydet'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onToggleMute}
              className="flex-1 h-10 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{muted ? 'Sessiz' : 'Ses Açık'}</span>
            </button>
            <button
              onClick={onExitToMainMenu}
              className="flex-1 h-10 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Ana Menü</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen">
        {/* Compact Top Bar (Mobile + Desktop) */}
        <header className="sticky top-0 z-20 h-14 bg-[#0B1528]/90 backdrop-blur-md border-b border-slate-800/80 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="md:hidden">
              <ClubCrest colors={club.colors} shortName={club.shortName} size={30} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-display font-bold text-white truncate">
                <span className="truncate">{club.name}</span>
                <span className="text-slate-500 font-normal">·</span>
                <span className="text-emerald-400 font-mono text-xs tabular-nums shrink-0">
                  {career.season}-{String(career.season + 1).slice(2)} · {career.currentWeek}. Hafta
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact />

            <button
              onClick={handleSaveClick}
              className={`min-h-[38px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                justSaved
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300'
              }`}
              title="Kariyeri Kaydet"
            >
              {justSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>{justSaved ? 'Kaydedildi' : 'Kaydet'}</span>
            </button>

            <button
              onClick={() => onNavigate('FINANCE')}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-xs font-mono font-bold text-emerald-300 tabular-nums transition-colors"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              {formatEuro(club.finances.transferBudget)}
            </button>
            <button
              onClick={() => onNavigate('OPPONENT_ANALYSIS')}
              className="md:hidden min-h-[38px] min-w-[38px] rounded-xl bg-slate-800/70 flex items-center justify-center text-slate-300"
              aria-label="Rakip Analizi"
            >
              <Crosshair className="w-4 h-4" />
            </button>
            <button
              onClick={onExitToMainMenu}
              className="md:hidden min-h-[38px] min-w-[38px] rounded-xl bg-slate-800/70 flex items-center justify-center text-slate-300"
              aria-label="Ana Menü"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('MANAGER_PROFILE')}
              className="hidden sm:flex min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-slate-800/70 hover:bg-slate-800 items-center gap-1.5 text-xs font-medium text-slate-200 transition-colors"
            >
              <Shield className="w-4 h-4 text-emerald-400" />
              <span className="hidden lg:inline whitespace-nowrap">{career.manager.name}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Page Content */}
        <main className="flex-1 p-4 lg:p-6 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0B1528]/95 backdrop-blur-md border-t border-slate-800/90 pb-safe">
        <div className="grid grid-cols-5 h-14 items-center">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeScreen === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onNavigate(tab.id)}
                className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-0.5 tracking-tight">{tab.label}</span>
                {tab.id === 'TRANSFERS' && incomingCount > 0 && (
                  <span className="absolute top-1.5 right-4 w-2 h-2 rounded-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
