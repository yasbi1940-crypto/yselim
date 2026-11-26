import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500/95 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-lg border border-amber-300/60">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Çevrimdışı Mod — Oyun cihazdaki kayıtlarla çalışıyor</span>
    </div>
  );
};
