import {
  ClubTactics,
  FormationId,
  PitchCoordinate,
  PlayStyleId,
  Player,
  Position,
  PositionGroup,
} from '../types/game';

export interface FormationSlot {
  label: string;
  preferredPositions: Position[];
  group: PositionGroup;
  coord: PitchCoordinate; // x: 0..100, y: 0..100 (0 = attacking goal, 100 = own goal)
}

export const FORMATIONS: Record<FormationId, { name: string; description: string; slots: FormationSlot[] }> = {
  '4-3-3': {
    name: '4-3-3',
    description: 'Kanat forvetli dengeli hücum dizilişi',
    slots: [
      { label: 'KL', preferredPositions: ['KL'], group: 'KL', coord: { x: 50, y: 90 } },
      { label: 'SLB', preferredPositions: ['SLB', 'STP'], group: 'DEF', coord: { x: 16, y: 73 } },
      { label: 'STP', preferredPositions: ['STP', 'MDO'], group: 'DEF', coord: { x: 38, y: 76 } },
      { label: 'STP', preferredPositions: ['STP', 'MDO'], group: 'DEF', coord: { x: 62, y: 76 } },
      { label: 'SĞB', preferredPositions: ['SĞB', 'STP'], group: 'DEF', coord: { x: 84, y: 73 } },
      { label: 'MDO', preferredPositions: ['MDO', 'MO'], group: 'ORT', coord: { x: 50, y: 57 } },
      { label: 'MO', preferredPositions: ['MO', 'MOO', 'MDO'], group: 'ORT', coord: { x: 31, y: 46 } },
      { label: 'MO', preferredPositions: ['MO', 'MOO', 'MDO'], group: 'ORT', coord: { x: 69, y: 46 } },
      { label: 'SLK', preferredPositions: ['SLK', 'MOO', 'SNT'], group: 'FOR', coord: { x: 20, y: 24 } },
      { label: 'SNT', preferredPositions: ['SNT', 'MOO'], group: 'FOR', coord: { x: 50, y: 17 } },
      { label: 'SĞK', preferredPositions: ['SĞK', 'MOO', 'SNT'], group: 'FOR', coord: { x: 80, y: 24 } },
    ],
  },
  '4-2-3-1': {
    name: '4-2-3-1',
    description: 'Çift ön libero ve yaratıcı 10 numara kontrolü',
    slots: [
      { label: 'KL', preferredPositions: ['KL'], group: 'KL', coord: { x: 50, y: 90 } },
      { label: 'SLB', preferredPositions: ['SLB', 'STP'], group: 'DEF', coord: { x: 16, y: 74 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 38, y: 77 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 62, y: 77 } },
      { label: 'SĞB', preferredPositions: ['SĞB', 'STP'], group: 'DEF', coord: { x: 84, y: 74 } },
      { label: 'MDO', preferredPositions: ['MDO', 'MO'], group: 'ORT', coord: { x: 36, y: 57 } },
      { label: 'MDO', preferredPositions: ['MDO', 'MO'], group: 'ORT', coord: { x: 64, y: 57 } },
      { label: 'SLK', preferredPositions: ['SLK', 'MOO'], group: 'ORT', coord: { x: 20, y: 36 } },
      { label: 'MOO', preferredPositions: ['MOO', 'MO'], group: 'ORT', coord: { x: 50, y: 35 } },
      { label: 'SĞK', preferredPositions: ['SĞK', 'MOO'], group: 'ORT', coord: { x: 80, y: 36 } },
      { label: 'SNT', preferredPositions: ['SNT'], group: 'FOR', coord: { x: 50, y: 16 } },
    ],
  },
  '4-4-2': {
    name: '4-4-2',
    description: 'Klasik çift forvet ve sağlam blok savunma',
    slots: [
      { label: 'KL', preferredPositions: ['KL'], group: 'KL', coord: { x: 50, y: 90 } },
      { label: 'SLB', preferredPositions: ['SLB', 'STP'], group: 'DEF', coord: { x: 16, y: 74 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 38, y: 76 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 62, y: 76 } },
      { label: 'SĞB', preferredPositions: ['SĞB', 'STP'], group: 'DEF', coord: { x: 84, y: 74 } },
      { label: 'SLK', preferredPositions: ['SLK', 'MO'], group: 'ORT', coord: { x: 17, y: 47 } },
      { label: 'MO', preferredPositions: ['MO', 'MDO'], group: 'ORT', coord: { x: 39, y: 50 } },
      { label: 'MO', preferredPositions: ['MO', 'MOO'], group: 'ORT', coord: { x: 61, y: 50 } },
      { label: 'SĞK', preferredPositions: ['SĞK', 'MO'], group: 'ORT', coord: { x: 83, y: 47 } },
      { label: 'SNT', preferredPositions: ['SNT', 'MOO'], group: 'FOR', coord: { x: 37, y: 19 } },
      { label: 'SNT', preferredPositions: ['SNT', 'MOO'], group: 'FOR', coord: { x: 63, y: 19 } },
    ],
  },
  '3-5-2': {
    name: '3-5-2',
    description: 'Kalabalık orta saha ve çift santrfor baskısı',
    slots: [
      { label: 'KL', preferredPositions: ['KL'], group: 'KL', coord: { x: 50, y: 90 } },
      { label: 'STP', preferredPositions: ['STP', 'SLB'], group: 'DEF', coord: { x: 26, y: 75 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 50, y: 77 } },
      { label: 'STP', preferredPositions: ['STP', 'SĞB'], group: 'DEF', coord: { x: 74, y: 75 } },
      { label: 'SLB', preferredPositions: ['SLB', 'SLK'], group: 'ORT', coord: { x: 14, y: 50 } },
      { label: 'MDO', preferredPositions: ['MDO', 'MO'], group: 'ORT', coord: { x: 36, y: 56 } },
      { label: 'MOO', preferredPositions: ['MOO', 'MO'], group: 'ORT', coord: { x: 50, y: 40 } },
      { label: 'MO', preferredPositions: ['MO', 'MDO'], group: 'ORT', coord: { x: 64, y: 56 } },
      { label: 'SĞB', preferredPositions: ['SĞB', 'SĞK'], group: 'ORT', coord: { x: 86, y: 50 } },
      { label: 'SNT', preferredPositions: ['SNT'], group: 'FOR', coord: { x: 37, y: 18 } },
      { label: 'SNT', preferredPositions: ['SNT'], group: 'FOR', coord: { x: 63, y: 18 } },
    ],
  },
  '3-4-3': {
    name: '3-4-3',
    description: 'Agresif üçlü hücum hattı ve yüksek tempo',
    slots: [
      { label: 'KL', preferredPositions: ['KL'], group: 'KL', coord: { x: 50, y: 90 } },
      { label: 'STP', preferredPositions: ['STP', 'SLB'], group: 'DEF', coord: { x: 26, y: 75 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 50, y: 77 } },
      { label: 'STP', preferredPositions: ['STP', 'SĞB'], group: 'DEF', coord: { x: 74, y: 75 } },
      { label: 'SLB', preferredPositions: ['SLB', 'SLK'], group: 'ORT', coord: { x: 15, y: 49 } },
      { label: 'MO', preferredPositions: ['MO', 'MDO'], group: 'ORT', coord: { x: 39, y: 52 } },
      { label: 'MO', preferredPositions: ['MO', 'MOO'], group: 'ORT', coord: { x: 61, y: 52 } },
      { label: 'SĞB', preferredPositions: ['SĞB', 'SĞK'], group: 'ORT', coord: { x: 85, y: 49 } },
      { label: 'SLK', preferredPositions: ['SLK', 'SNT'], group: 'FOR', coord: { x: 22, y: 23 } },
      { label: 'SNT', preferredPositions: ['SNT'], group: 'FOR', coord: { x: 50, y: 16 } },
      { label: 'SĞK', preferredPositions: ['SĞK', 'SNT'], group: 'FOR', coord: { x: 78, y: 23 } },
    ],
  },
  '5-3-2': {
    name: '5-3-2',
    description: 'Beşli savunma güvenliği ve hızlı geçiş oyunu',
    slots: [
      { label: 'KL', preferredPositions: ['KL'], group: 'KL', coord: { x: 50, y: 90 } },
      { label: 'SLB', preferredPositions: ['SLB', 'SLK'], group: 'DEF', coord: { x: 13, y: 69 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 32, y: 76 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 50, y: 78 } },
      { label: 'STP', preferredPositions: ['STP'], group: 'DEF', coord: { x: 68, y: 76 } },
      { label: 'SĞB', preferredPositions: ['SĞB', 'SĞK'], group: 'DEF', coord: { x: 87, y: 69 } },
      { label: 'MDO', preferredPositions: ['MDO', 'MO'], group: 'ORT', coord: { x: 50, y: 54 } },
      { label: 'MO', preferredPositions: ['MO', 'MOO'], group: 'ORT', coord: { x: 31, y: 45 } },
      { label: 'MO', preferredPositions: ['MO', 'MOO'], group: 'ORT', coord: { x: 69, y: 45 } },
      { label: 'SNT', preferredPositions: ['SNT'], group: 'FOR', coord: { x: 37, y: 19 } },
      { label: 'SNT', preferredPositions: ['SNT'], group: 'FOR', coord: { x: 63, y: 19 } },
    ],
  },
};

export interface PlayStyleMeta {
  id: PlayStyleId;
  name: string;
  shortDesc: string;
  attackMod: number;
  defenseMod: number;
  possessionMod: number;
  staminaDrain: number;
  pressingIntensity: number;
}

export const PLAY_STYLES: Record<PlayStyleId, PlayStyleMeta> = {
  PAS_OYUNU: {
    id: 'PAS_OYUNU',
    name: 'Pas Oyunu',
    shortDesc: 'Kısa ve hızlı paslarla savunma kilidini açar.',
    attackMod: 1.03,
    defenseMod: 1.0,
    possessionMod: 5,
    staminaDrain: 1.0,
    pressingIntensity: 0.5,
  },
  KONTRA_ATAK: {
    id: 'KONTRA_ATAK',
    name: 'Kontra Atak',
    shortDesc: 'Derinde bekleyip hızlı kanat ve santrfor çıkışları arar.',
    attackMod: 1.04,
    defenseMod: 1.05,
    possessionMod: -8,
    staminaDrain: 0.95,
    pressingIntensity: 0.35,
  },
  KANAT_OYUNU: {
    id: 'KANAT_OYUNU',
    name: 'Kanat Oyunu',
    shortDesc: 'Çizgiye inen ortalar ve bek bindirmeleriyle tehlike üretir.',
    attackMod: 1.05,
    defenseMod: 0.98,
    possessionMod: 0,
    staminaDrain: 1.05,
    pressingIntensity: 0.55,
  },
  YUKSEK_PRES: {
    id: 'YUKSEK_PRES',
    name: 'Yüksek Pres',
    shortDesc: 'Rakibi kendi sahasında boğar, yorgunluk riski yüksektir.',
    attackMod: 1.07,
    defenseMod: 0.96,
    possessionMod: 6,
    staminaDrain: 1.25,
    pressingIntensity: 0.9,
  },
  SAVUNMA_AGIRLIKLI: {
    id: 'SAVUNMA_AGIRLIKLI',
    name: 'Savunma Ağırlıklı',
    shortDesc: 'Katı blok savunması ile gol yememeye odaklanır.',
    attackMod: 0.92,
    defenseMod: 1.11,
    possessionMod: -9,
    staminaDrain: 0.9,
    pressingIntensity: 0.25,
  },
  TOPA_SAHIP_OLMA: {
    id: 'TOPA_SAHIP_OLMA',
    name: 'Topa Sahip Olma',
    shortDesc: 'Sabırlı pas trafiğiyle oyunun temposunu tamamen kontrol eder.',
    attackMod: 1.01,
    defenseMod: 1.03,
    possessionMod: 10,
    staminaDrain: 0.98,
    pressingIntensity: 0.6,
  },
};

export function getPositionGroup(pos: Position): PositionGroup {
  if (pos === 'KL') return 'KL';
  if (pos === 'STP' || pos === 'SLB' || pos === 'SĞB') return 'DEF';
  if (pos === 'MDO' || pos === 'MO' || pos === 'MOO') return 'ORT';
  return 'FOR';
}

export function isPlayerAvailable(player: Player): boolean {
  return !player.injury && player.suspensionMatches <= 0;
}

export function fitScoreForSlot(player: Player, slot: FormationSlot): number {
  const base = player.overall * (0.65 + (player.condition / 100) * 0.35);
  if (slot.preferredPositions[0] === player.position) return base + 12;
  if (slot.preferredPositions.includes(player.position)) return base + 6;
  if (getPositionGroup(player.position) === slot.group) return base;
  if (slot.group === 'KL' || player.position === 'KL') return base - 40;
  return base - 12;
}

export function pickBestTacticsForClub(
  clubPlayers: Player[],
  formation: FormationId = '4-3-3',
  playStyle: PlayStyleId = 'PAS_OYUNU'
): ClubTactics {
  const formDef = FORMATIONS[formation];
  const available = clubPlayers.filter(isPlayerAvailable);
  const pool = available.length >= 11 ? available : clubPlayers;
  const used = new Set<string>();
  const lineupIds: string[] = [];

  for (const slot of formDef.slots) {
    let bestPlayer: Player | null = null;
    let bestScore = -999;
    for (const p of pool) {
      if (used.has(p.id)) continue;
      const sc = fitScoreForSlot(p, slot);
      if (sc > bestScore) {
        bestScore = sc;
        bestPlayer = p;
      }
    }
    if (!bestPlayer) {
      const fallback = clubPlayers.find((p) => !used.has(p.id));
      if (fallback) {
        bestPlayer = fallback;
      }
    }
    if (bestPlayer) {
      used.add(bestPlayer.id);
      lineupIds.push(bestPlayer.id);
    }
  }

  const benchIds = clubPlayers
    .filter((p) => !used.has(p.id) && isPlayerAvailable(p))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 7)
    .map((p) => p.id);

  return {
    formation,
    playStyle,
    lineupIds,
    benchIds,
    customSlots: formDef.slots.map((s) => ({ ...s.coord })),
  };
}

export type PositionFitLevel = 'NATURAL' | 'SECONDARY' | 'OUT_OF_POS' | 'SEVERE';

export interface EffectiveSlotRating {
  effectiveOverall: number;
  penalty: number;
  fitLevel: PositionFitLevel;
  assignedGroup: PositionGroup;
  assignedLabel: string;
}

function inferGroupFromCoord(coord: PitchCoordinate, fallbackGroup: PositionGroup): PositionGroup {
  if (coord.y >= 83 && coord.x >= 35 && coord.x <= 65) return 'KL';
  if (coord.y >= 62) return 'DEF';
  if (coord.y >= 32) return 'ORT';
  if (coord.y < 32) return 'FOR';
  return fallbackGroup;
}

export function getSlotEffectiveOverall(
  player: Player,
  slot: FormationSlot,
  customCoord?: PitchCoordinate
): EffectiveSlotRating {
  const playerGroup = getPositionGroup(player.position);
  const movedFar =
    customCoord !== undefined &&
    Math.hypot(customCoord.x - slot.coord.x, customCoord.y - slot.coord.y) > 16;

  const targetGroup = movedFar && customCoord ? inferGroupFromCoord(customCoord, slot.group) : slot.group;
  const assignedLabel = movedFar ? targetGroup : slot.label;

  let penalty = 0;
  let fitLevel: PositionFitLevel = 'NATURAL';

  // Goalkeeper vs outfield mismatch is severe in either direction
  if (playerGroup === 'KL' && targetGroup !== 'KL') {
    penalty = Math.max(28, Math.round(player.overall * 0.42));
    fitLevel = 'SEVERE';
  } else if (playerGroup !== 'KL' && targetGroup === 'KL') {
    penalty = Math.max(32, Math.round(player.overall * 0.48));
    fitLevel = 'SEVERE';
  } else if (!movedFar && slot.preferredPositions[0] === player.position) {
    penalty = 0;
    fitLevel = 'NATURAL';
  } else if (!movedFar && slot.preferredPositions.includes(player.position)) {
    penalty = 3;
    fitLevel = 'SECONDARY';
  } else if (playerGroup === targetGroup) {
    // Same zone (e.g. SLB at STP, MDO at MOO, SLK at SNT)
    penalty = movedFar ? 5 : 6;
    fitLevel = 'OUT_OF_POS';
  } else if (
    (playerGroup === 'DEF' && targetGroup === 'ORT') ||
    (playerGroup === 'ORT' && targetGroup === 'DEF') ||
    (playerGroup === 'ORT' && targetGroup === 'FOR') ||
    (playerGroup === 'FOR' && targetGroup === 'ORT')
  ) {
    // Adjacent zone (e.g. DEF <-> ORT or ORT <-> FOR)
    penalty = 14;
    fitLevel = 'OUT_OF_POS';
  } else {
    // Opposite end of pitch (DEF <-> FOR)
    penalty = 24;
    fitLevel = 'SEVERE';
  }

  const effectiveOverall = Math.max(25, player.overall - penalty);
  return {
    effectiveOverall,
    penalty: player.overall - effectiveOverall,
    fitLevel,
    assignedGroup: targetGroup,
    assignedLabel,
  };
}

export function calculateTeamRatings(
  tactics: ClubTactics,
  playersMap: Record<string, Player>
): { attack: number; midfield: number; defense: number; overall: number } {
  const slots = FORMATIONS[tactics.formation].slots;
  const entries = tactics.lineupIds
    .slice(0, 11)
    .map((id, idx) => {
      const p = playersMap[id];
      const slot = slots[idx];
      if (!p || !slot) return null;
      const eff = getSlotEffectiveOverall(p, slot, tactics.customSlots[idx]);
      return { player: p, eff };
    })
    .filter((x): x is { player: Player; eff: EffectiveSlotRating } => Boolean(x));

  if (entries.length === 0) return { attack: 65, midfield: 65, defense: 65, overall: 65 };

  const defs = entries.filter((e) => e.eff.assignedGroup === 'KL' || e.eff.assignedGroup === 'DEF');
  const mids = entries.filter((e) => e.eff.assignedGroup === 'ORT');
  const fwds = entries.filter((e) => e.eff.assignedGroup === 'FOR');

  const avg = (arr: typeof entries, fallback: number) =>
    arr.length ? Math.round(arr.reduce((s, e) => s + e.eff.effectiveOverall, 0) / arr.length) : fallback;

  const overall = Math.round(entries.reduce((s, e) => s + e.eff.effectiveOverall, 0) / entries.length);
  return {
    defense: avg(defs, overall),
    midfield: avg(mids, overall),
    attack: avg(fwds, overall),
    overall,
  };
}

function hashClubIdentity(clubId: string): number {
  let h = 0;
  for (let i = 0; i < clubId.length; i++) {
    h = (h * 31 + clubId.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function chooseSmartAITactics(
  clubId: string,
  clubReputation: number,
  clubPlayers: Player[],
  opponentReputation?: number,
  isHome = true
): ClubTactics {
  const formations: FormationId[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '3-4-3', '5-3-2'];
  const repGap = opponentReputation !== undefined ? clubReputation - opponentReputation : 0;
  const effectiveGap = repGap + (isHome ? 2 : -2);
  const idHash = hashClubIdentity(clubId);

  let bestFormation: FormationId = '4-3-3';
  let bestScore = -99999;
  let bestPick: ClubTactics | null = null;

  for (let fIdx = 0; fIdx < formations.length; fIdx++) {
    const fId = formations[fIdx];
    const formDef = FORMATIONS[fId];
    const pick = pickBestTacticsForClub(clubPlayers, fId, 'PAS_OYUNU');

    // Sum actual player fit across the 11 chosen slots
    let score = 0;
    for (let i = 0; i < formDef.slots.length; i++) {
      const pid = pick.lineupIds[i];
      const p = clubPlayers.find((cp) => cp.id === pid);
      if (p) {
        score += fitScoreForSlot(p, formDef.slots[i]);
      }
    }

    // Tactical matchup adjustments
    if (effectiveGap <= -6) {
      if (fId === '5-3-2') score += 9;
      else if (fId === '4-2-3-1' || fId === '4-4-2') score += 5;
      else if (fId === '3-4-3') score -= 7;
    } else if (effectiveGap >= 5) {
      if (fId === '4-3-3' || fId === '4-2-3-1' || fId === '3-4-3') score += 5;
      else if (fId === '5-3-2') score -= 6;
    }

    // Slight deterministic tactical identity preference per club for realistic league variety
    if ((idHash + fIdx) % formations.length === 0) {
      score += 3.5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestFormation = fId;
      bestPick = pick;
    }
  }

  const chosenLineup = (bestPick?.lineupIds || [])
    .map((pid) => clubPlayers.find((p) => p.id === pid))
    .filter((p): p is Player => Boolean(p));

  const avgAttr = (fn: (p: Player) => number, fallback = 70) =>
    chosenLineup.length ? chosenLineup.reduce((s, p) => s + fn(p), 0) / chosenLineup.length : fallback;

  const avgPace = avgAttr((p) => p.attributes.pace);
  const avgPassing = avgAttr((p) => p.attributes.passing);
  const avgDef = avgAttr((p) => p.attributes.defending);
  const avgStamina = avgAttr((p) => p.attributes.stamina);
  const wingerCount = chosenLineup.filter((p) => p.position === 'SLK' || p.position === 'SĞK').length;

  const styleScores: Record<PlayStyleId, number> = {
    PAS_OYUNU: avgPassing * 0.45 + (idHash % 5 === 0 ? 4 : 0),
    KONTRA_ATAK: avgPace * 0.35 + avgDef * 0.15 + (effectiveGap <= -4 ? 12 : effectiveGap <= 0 ? 4 : -4),
    KANAT_OYUNU: wingerCount * 6 + avgPace * 0.25 + (bestFormation === '4-3-3' || bestFormation === '4-4-2' ? 5 : 0),
    YUKSEK_PRES:
      avgStamina * 0.42 +
      avgPace * 0.2 +
      (effectiveGap >= 2 && avgStamina >= 72 ? 8 : -5) +
      (clubReputation >= 80 ? 3 : 0),
    SAVUNMA_AGIRLIKLI: avgDef * 0.42 + (effectiveGap <= -7 ? 13 : effectiveGap <= -3 ? 4 : -8),
    TOPA_SAHIP_OLMA: avgPassing * 0.48 + (effectiveGap >= 4 ? 9 : 0) + (clubReputation >= 82 ? 4 : -2),
  };

  let bestStyle: PlayStyleId = 'PAS_OYUNU';
  let bestStyleScore = -999;
  for (const sId of Object.keys(styleScores) as PlayStyleId[]) {
    if (styleScores[sId] > bestStyleScore) {
      bestStyleScore = styleScores[sId];
      bestStyle = sId;
    }
  }

  return pickBestTacticsForClub(clubPlayers, bestFormation, bestStyle);
}

