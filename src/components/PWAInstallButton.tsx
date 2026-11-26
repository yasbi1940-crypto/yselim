import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // If already running as an installed standalone app, hide the button
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <>
      <button
        onClick={handleClick}
        className={
          compact
            ? 'min-h-[38px] px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition-colors'
            : 'inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 px-4 py-2.5 text-xs sm:text-sm font-display font-bold text-sky-200 transition-colors'
        }
        title="Uygulamayı Cihaza Kur"
      >
        <Download className="w-4 h-4 shrink-0 text-sky-400" />
        <span>{compact ? 'Uygulama' : 'Telefona Uygulama Olarak Kur'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0C172D] border border-slate-700 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-white">
                    AVRUPA MENAJERİ — Mobil Uygulama Kurulumu
                  </h3>
                  <p className="text-xs text-slate-400">
                    Ana ekrana kurarak tarayıcı olmadan çevrimdışı oynayın
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="p-3.5 rounded-xl bg-[#070E1C] border border-slate-800 space-y-2 text-xs text-slate-300 leading-relaxed">
                <div className="font-semibold text-emerald-400">iPhone / iPad (Safari) Kurulumu:</div>
                <p>1. Safari alt menüsündeki <strong>Paylaş</strong> simgesine dokunun.</p>
                <p>2. Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine basın.</p>
                <p>3. Sağ üstten <strong>Ekle</strong> diyerek oyunu ana ekrana kurun.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl bg-[#070E1C] border border-slate-800 space-y-2 text-xs text-slate-300 leading-relaxed">
                  <div className="font-semibold text-emerald-400">Android (Chrome / Edge) Kurulumu:</div>
                  <p>1. Paylaşılan uygulama bağlantısını telefonunuzda <strong>Chrome</strong> ile yeni sekmede açın.</p>
                  <p>2. Sağ üstteki <strong>⋮ (Üç Nokta)</strong> menüsüne dokunun.</p>
                  <p>3. <strong>Uygulamayı yükle</strong> veya <strong>Ana ekrana ekle</strong> seçeneğini seçin.</p>
                </div>
                <div className="p-3 rounded-xl bg-[#070E1C] border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
                  Kurulum tamamlandığında <strong>AVRUPA MENAJERİ</strong> telefonunuzda tam ekran, simgeli ve internet bağlantısı olmadan da çalışan bir uygulama olarak açılır.
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyUrl}
                className="flex-1 h-10 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Adres Kopyalandı!' : 'Uygulama Linkini Kopyala'}</span>
              </button>
              <button
                onClick={() => setShowGuide(false)}
                className="h-10 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
