import React, { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface NewCareerScreenProps {
  onBack: () => void;
  onContinue: (name: string, nationality: string, age: number) => void;
}

const NATIONALITIES = [
  'Türkiye',
  'İngiltere',
  'İspanya',
  'Almanya',
  'İtalya',
  'Fransa',
  'Portekiz',
  'Hollanda',
  'Belçika',
  'İskoçya',
  'Avusturya',
  'İsviçre',
  'Yunanistan',
  'Danimarka',
  'Norveç',
  'İsveç',
  'Polonya',
  'Çekya',
  'Hırvatistan',
  'Sırbistan',
];

export const NewCareerScreen: React.FC<NewCareerScreenProps> = ({ onBack, onContinue }) => {
  const [name, setName] = useState('Emre Yılmaz');
  const [nationality, setNationality] = useState('Türkiye');
  const [age, setAge] = useState(38);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onContinue(name.trim() || 'Teknik Direktör', nationality, age);
  };

  return (
    <div className="min-h-screen bg-[#070E1C] text-slate-100 flex flex-col">
      <header className="h-14 border-b border-slate-800/80 px-4 flex items-center justify-between max-w-3xl w-full mx-auto">
        <button
          onClick={onBack}
          className="h-10 px-3 rounded-xl hover:bg-slate-800/70 text-slate-300 flex items-center gap-2 text-sm font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Geri</span>
        </button>
        <div className="font-display font-bold text-sm text-white">Yeni Kariyer · Adım 1/3</div>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10">
        <form onSubmit={handleSubmit} className="rounded-2xl bg-[#0C172D] border border-slate-800/80 p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <img
              src="/src/assets/images/manager_avatar_default_1795716741097.jpg"
              alt="Teknik direktör portresi"
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-2xl object-cover border border-slate-700 shrink-0"
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Teknik Direktör Profilini Oluştur</h1>
              <p className="mt-1 text-sm text-slate-400">
                Kariyerin boyunca kazanacağın kupalar ve maç sonuçları teknik direktör itibarını şekillendirecek.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Teknik Direktör Adı ve Soyadı</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
                placeholder="Adınız Soyadınız"
                className="w-full h-12 px-4 rounded-xl bg-[#070E1C] border border-slate-700 focus:border-emerald-500 focus:outline-none text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Uyruk</label>
              <select
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                className="w-full h-12 px-4 rounded-xl bg-[#070E1C] border border-slate-700 focus:border-emerald-500 focus:outline-none text-sm text-white"
              >
                {NATIONALITIES.map((nat) => (
                  <option key={nat} value={nat}>
                    {nat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Yaş ({age})</label>
              <input
                type="range"
                min={28}
                max={68}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full h-12 accent-emerald-500"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#081022] border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
            Bu kariyerde yönetim kurulu baskısı veya görevden alınma bulunmaz. Seçtiğin kulübü uzun vadeli planlarla dilediğin gibi yönetebilirsin.
          </div>

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <span>Ülke ve Lig Seçimine Geç</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </main>
    </div>
  );
};
