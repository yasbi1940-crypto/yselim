import { CareerState, SaveSlotSummary } from '../types/game';

const INDEX_KEY = 'avrupa_menajeri_saves_index_v1';
const SAVE_PREFIX = 'avrupa_menajeri_save_v1_';

export function listSaveSlots(): SaveSlotSummary[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveSlotSummary[];
    return parsed.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
}

export function saveCareer(career: CareerState): void {
  try {
    const updated: CareerState = {
      ...career,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${SAVE_PREFIX}${career.saveId}`, JSON.stringify(updated));

    const userClub = updated.clubs[updated.userClubId];
    const userLeague = userClub ? updated.leagues[userClub.leagueId] : undefined;
    const summary: SaveSlotSummary = {
      saveId: updated.saveId,
      managerName: updated.manager.name,
      clubId: updated.userClubId,
      clubName: userClub?.name ?? 'Kulüp',
      leagueName: userLeague ? `${userLeague.country} · ${userLeague.name}` : 'Avrupa Ligi',
      season: updated.season,
      currentWeek: updated.currentWeek,
      updatedAt: updated.updatedAt,
      reputation: updated.manager.reputation,
    };

    const existing = listSaveSlots().filter((s) => s.saveId !== career.saveId);
    localStorage.setItem(INDEX_KEY, JSON.stringify([summary, ...existing].slice(0, 8)));
  } catch (e) {
    console.warn('Kariyer kaydedilemedi:', e);
  }
}

export function loadCareer(saveId: string): CareerState | null {
  try {
    const raw = localStorage.getItem(`${SAVE_PREFIX}${saveId}`);
    if (!raw) return null;
    return JSON.parse(raw) as CareerState;
  } catch {
    return null;
  }
}

export function deleteCareer(saveId: string): void {
  try {
    localStorage.removeItem(`${SAVE_PREFIX}${saveId}`);
    const existing = listSaveSlots().filter((s) => s.saveId !== saveId);
    localStorage.setItem(INDEX_KEY, JSON.stringify(existing));
  } catch {
    // ignore
  }
}

export function formatEuro(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}€${(abs / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}€${Math.round(abs / 1_000)}B`;
  }
  return `${sign}€${Math.round(abs)}`;
}

export function formatEuroFull(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTR(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
