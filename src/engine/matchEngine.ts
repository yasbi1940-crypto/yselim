import {
  Club,
  ClubStanding,
  MatchEvent,
  MatchFixture,
  MatchPlayerRating,
  MatchStats,
  Player,
  PlayerInjury,
  PositionGroup,
} from '../types/game';
import { nextId } from './generator';
import {
  FORMATIONS,
  getPositionGroup,
  getSlotEffectiveOverall,
  PLAY_STYLES,
  pickBestTacticsForClub,
} from './tactics';

const INJURY_TYPES: { name: string; minWeeks: number; maxWeeks: number }[] = [
  { name: 'Kas Zorlanması', minWeeks: 1, maxWeeks: 2 },
  { name: 'Ayak Bileği Burkulması', minWeeks: 2, maxWeeks: 4 },
  { name: 'Arka Adale Çekmesi', minWeeks: 2, maxWeeks: 5 },
  { name: 'Diz Bağları Zedelenmesi', minWeeks: 4, maxWeeks: 7 },
  { name: 'Omuz Çıkığı', minWeeks: 2, maxWeeks: 4 },
];

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pickWeighted<T>(items: T[], weightFn: (item: T) => number): T | null {
  if (items.length === 0) return null;
  const weights = items.map((i) => Math.max(0.1, weightFn(i)));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export interface SlotAssignmentInfo {
  assignedGroup: PositionGroup;
  effectiveOverall: number;
  penalty: number;
}

export interface TeamMatchContext {
  club: Club;
  lineup: Player[];
  gk: Player | null;
  gkEffectiveRating: number;
  slotAssignments: Record<string, SlotAssignmentInfo>;
  attackPower: number;
  midfieldPower: number;
  defensePower: number;
  possessionBonus: number;
  pressing: number;
  avgStamina: number;
  staminaDrain: number;
}

export function buildTeamMatchContext(
  club: Club,
  playersMap: Record<string, Player>,
  isHome: boolean
): TeamMatchContext {
  const validLineup = club.tactics.lineupIds
    .map((id) => playersMap[id])
    .filter((p) => p && !p.injury && p.suspensionMatches <= 0);

  const usedTactics =
    validLineup.length >= 10
      ? club.tactics
      : pickBestTacticsForClub(
          club.playerIds.map((id) => playersMap[id]).filter(Boolean),
          club.tactics.formation,
          club.tactics.playStyle
        );

  const formationSlots = FORMATIONS[usedTactics.formation].slots;
  const entries: { player: Player; assignedGroup: PositionGroup; effectiveOverall: number; penalty: number }[] = [];
  const slotAssignments: Record<string, SlotAssignmentInfo> = {};

  usedTactics.lineupIds.slice(0, 11).forEach((id, idx) => {
    const p = playersMap[id];
    if (!p || p.injury || p.suspensionMatches > 0) return;
    const slot = formationSlots[idx] || formationSlots[0];
    const eff = getSlotEffectiveOverall(p, slot, usedTactics.customSlots[idx]);
    entries.push({
      player: p,
      assignedGroup: eff.assignedGroup,
      effectiveOverall: eff.effectiveOverall,
      penalty: eff.penalty,
    });
    slotAssignments[p.id] = {
      assignedGroup: eff.assignedGroup,
      effectiveOverall: eff.effectiveOverall,
      penalty: eff.penalty,
    };
  });

  const lineup = entries.map((e) => e.player);
  const style = PLAY_STYLES[club.tactics.playStyle];

  const gkEntry = entries.find((e) => e.assignedGroup === 'KL') || entries[0] || null;
  const gk = gkEntry ? gkEntry.player : null;
  const gkEffectiveRating = gkEntry
    ? gkEntry.player.position === 'KL' && gkEntry.assignedGroup === 'KL'
      ? gkEntry.player.attributes.goalkeeping
      : Math.min(gkEntry.player.attributes.goalkeeping, Math.max(22, Math.round(gkEntry.effectiveOverall * 0.85)))
    : 65;

  const defs = entries.filter((e) => e.assignedGroup === 'DEF');
  const mids = entries.filter((e) => e.assignedGroup === 'ORT');
  const fwds = entries.filter((e) => e.assignedGroup === 'FOR');

  const effectiveOvr = (e: (typeof entries)[number]) =>
    e.effectiveOverall * (0.74 + (e.player.condition / 100) * 0.26) * (0.95 + (e.player.morale / 100) * 0.1);
  const avg = (arr: typeof entries, fallback: number) =>
    arr.length > 0 ? arr.reduce((s, e) => s + effectiveOvr(e), 0) / arr.length : fallback;

  const teamBase = entries.length ? avg(entries, club.reputation) : club.reputation;
  const homeBoost = isHome ? 1.8 : 0;
  const avgStamina = lineup.length
    ? lineup.reduce((s, p) => s + p.attributes.stamina, 0) / lineup.length
    : 72;

  return {
    club,
    lineup,
    gk,
    gkEffectiveRating,
    slotAssignments,
    attackPower: avg(fwds, teamBase) * style.attackMod + homeBoost,
    midfieldPower: avg(mids, teamBase) + homeBoost * 0.55,
    defensePower: (avg(defs, teamBase) * 0.72 + (gkEntry ? effectiveOvr(gkEntry) : teamBase) * 0.28) * style.defenseMod + homeBoost * 0.5,
    possessionBonus: style.possessionMod,
    pressing: style.pressingIntensity,
    avgStamina,
    staminaDrain: style.staminaDrain,
  };
}

export interface SimulatedMatchOutcome {
  homeGoals: number;
  awayGoals: number;
  stats: MatchStats;
  events: MatchEvent[];
  playerRatings: MatchPlayerRating[];
  motmPlayerId: string;
  injuriesCreated: { playerId: string; injury: PlayerInjury }[];
  penaltiesWinnerId?: string | null;
}

export function simulateMatchFull(
  fixture: MatchFixture,
  homeClub: Club,
  awayClub: Club,
  playersMap: Record<string, Player>,
  allowPenalties = false
): SimulatedMatchOutcome {
  const homeCtx = buildTeamMatchContext(homeClub, playersMap, true);
  const awayCtx = buildTeamMatchContext(awayClub, playersMap, false);

  const midDiff = homeCtx.midfieldPower - awayCtx.midfieldPower;
  const possDiff = homeCtx.possessionBonus - awayCtx.possessionBonus;
  const homePoss = clamp(Math.round(50 + midDiff * 1.1 + possDiff * 0.65 + rand(-4, 4)), 28, 72);
  const awayPoss = 100 - homePoss;

  let homeGoals = 0;
  let awayGoals = 0;
  let homeShots = 0;
  let awayShots = 0;
  let homeOnTarget = 0;
  let awayOnTarget = 0;
  let homeCorners = 0;
  let awayCorners = 0;
  let homeFouls = 0;
  let awayFouls = 0;
  let homeYellows = 0;
  let awayYellows = 0;
  let homeReds = 0;
  let awayReds = 0;
  let homeXG = 0;
  let awayXG = 0;

  const events: MatchEvent[] = [
    {
      id: nextId('ev'),
      minute: 1,
      type: 'KICKOFF',
      teamSide: 'NEUTRAL',
      description: `Hakem düdüğü çaldı! ${homeClub.name} - ${awayClub.name} mücadelesi başladı.`,
      isKeyMoment: false,
      pitchX: 50,
      pitchY: 50,
    },
  ];

  const cardedPlayerIds = new Set<string>();
  const redCardedIds = new Set<string>();
  const injuredIds = new Set<string>();
  const injuriesCreated: { playerId: string; injury: PlayerInjury }[] = [];

  const ratingBonus: Record<string, number> = {};
  const playerGoals: Record<string, number> = {};
  const playerAssists: Record<string, number> = {};
  const playerYellows: Record<string, boolean> = {};
  const playerReds: Record<string, boolean> = {};

  const addRating = (pid: string, delta: number) => {
    ratingBonus[pid] = (ratingBonus[pid] || 0) + delta;
  };

  // Tactical style matchup edges
  const homeStyle = homeClub.tactics.playStyle;
  const awayStyle = awayClub.tactics.playStyle;
  const homeCounterEdge = homeStyle === 'KONTRA_ATAK' && awayStyle === 'YUKSEK_PRES' ? 2.0 : 0;
  const awayCounterEdge = awayStyle === 'KONTRA_ATAK' && homeStyle === 'YUKSEK_PRES' ? 2.0 : 0;

  // Smooth non-linear attack advantage so rating gaps feel real without absurd 7-0 blowouts
  const homeEffAtt = homeCtx.attackPower + homeCounterEdge;
  const awayEffAtt = awayCtx.attackPower + awayCounterEdge;
  const homeAttackAdvantage = Math.tanh((homeEffAtt - awayCtx.defensePower) / 14) * 0.044;
  const awayAttackAdvantage = Math.tanh((awayEffAtt - homeCtx.defensePower) / 14) * 0.044;

  for (let minute = 2; minute <= 90; minute++) {
    if (minute === 46) {
      events.push({
        id: nextId('ev'),
        minute: 45,
        type: 'HALFTIME',
        teamSide: 'NEUTRAL',
        description: `İlk yarı sona erdi: ${homeClub.name} ${homeGoals} - ${awayGoals} ${awayClub.name}.`,
        isKeyMoment: false,
        pitchX: 50,
        pitchY: 50,
      });
    }

    const homeRedPenalty = homeReds * 0.055;
    const awayRedPenalty = awayReds * 0.055;

    // Scoreline-aware tempo & game management (leading teams control risk, trailing teams tighten block or push)
    const homeLead = homeGoals - awayGoals;
    const awayLead = awayGoals - homeGoals;
    const homeTempoMod =
      homeLead >= 4 ? 0.34 : homeLead === 3 ? 0.5 : homeLead === 2 ? 0.72 : homeLead === 1 ? 0.94 : homeLead <= -2 ? 1.12 : 1.0;
    const awayTempoMod =
      awayLead >= 4 ? 0.34 : awayLead === 3 ? 0.5 : awayLead === 2 ? 0.72 : awayLead === 1 ? 0.94 : awayLead <= -2 ? 1.12 : 1.0;

    // Late-game stamina factor (70'+)
    const homeFatigue = minute >= 70 ? clamp((homeCtx.avgStamina - 70) * 0.002 - (homeCtx.staminaDrain - 1) * 0.025, -0.04, 0.02) : 0;
    const awayFatigue = minute >= 70 ? clamp((awayCtx.avgStamina - 70) * 0.002 - (awayCtx.staminaDrain - 1) * 0.025, -0.04, 0.02) : 0;

    const homeChanceProb = clamp(
      (0.155 + homeAttackAdvantage - homeRedPenalty + awayRedPenalty * 0.45 + homeFatigue) * homeTempoMod,
      0.045,
      0.215
    );
    const awayChanceProb = clamp(
      (0.142 + awayAttackAdvantage - awayRedPenalty + homeRedPenalty * 0.45 + awayFatigue) * awayTempoMod,
      0.045,
      0.205
    );

    const roll = Math.random();
    let attackingSide: 'HOME' | 'AWAY' | null = null;
    if (roll < homeChanceProb) attackingSide = 'HOME';
    else if (roll < homeChanceProb + awayChanceProb) attackingSide = 'AWAY';

    if (attackingSide) {
      const attCtx = attackingSide === 'HOME' ? homeCtx : awayCtx;
      const defCtx = attackingSide === 'HOME' ? awayCtx : homeCtx;
      const attLead = attackingSide === 'HOME' ? homeLead : awayLead;

      const getAssignedGroup = (ctx: TeamMatchContext, p: Player): PositionGroup =>
        ctx.slotAssignments[p.id]?.assignedGroup ?? getPositionGroup(p.position);
      const getSlotFactor = (ctx: TeamMatchContext, p: Player): number =>
        clamp(1 - (ctx.slotAssignments[p.id]?.penalty || 0) * 0.015, 0.52, 1.0);

      const eligibleAttackers = attCtx.lineup.filter(
        (p) => getAssignedGroup(attCtx, p) !== 'KL' && !redCardedIds.has(p.id) && !injuredIds.has(p.id)
      );
      const eligibleDefenders = defCtx.lineup.filter(
        (p) => getAssignedGroup(defCtx, p) !== 'KL' && !redCardedIds.has(p.id) && !injuredIds.has(p.id)
      );

      const shooter = pickWeighted(eligibleAttackers, (p) => {
        const g = getAssignedGroup(attCtx, p);
        const posW = g === 'FOR' ? 6 : g === 'ORT' ? 2.6 : 0.7;
        return posW * ((p.attributes.shooting * getSlotFactor(attCtx, p)) / 70);
      });

      const assister = pickWeighted(
        eligibleAttackers.filter((p) => p.id !== shooter?.id),
        (p) => {
          const g = getAssignedGroup(attCtx, p);
          const wingBonus =
            attCtx.club.tactics.playStyle === 'KANAT_OYUNU' &&
            (p.position === 'SLK' || p.position === 'SĞK' || p.position === 'SLB' || p.position === 'SĞB')
              ? 1.5
              : 1.0;
          const posW = g === 'ORT' ? 4.5 : g === 'FOR' ? 2.8 : 1.4;
          return posW * wingBonus * ((p.attributes.passing * getSlotFactor(attCtx, p)) / 70);
        }
      );

      const defender = pickWeighted(eligibleDefenders, (p) => {
        const g = getAssignedGroup(defCtx, p);
        return (g === 'DEF' ? 4.5 : 1.8) * ((p.attributes.defending * getSlotFactor(defCtx, p)) / 70);
      });

      const gk = defCtx.gk;
      const attackDirX = attackingSide === 'HOME' ? rand(78, 94) : rand(6, 22);
      const pitchY = rand(22, 78);

      // First check if defender makes a critical tackle before shot
      const trailingCompactness = attLead >= 2 ? 0.045 : 0;
      const tackleProb = clamp(
        0.26 + Math.tanh((defCtx.defensePower - attCtx.attackPower) / 16) * 0.08 + trailingCompactness,
        0.16,
        0.4
      );
      if (Math.random() < tackleProb && defender) {
        if (Math.random() < 0.45) {
          if (attackingSide === 'HOME') homeCorners += 1;
          else awayCorners += 1;
        }
        addRating(defender.id, 0.25);
        events.push({
          id: nextId('ev'),
          minute,
          type: 'TACKLE',
          teamSide: attackingSide === 'HOME' ? 'AWAY' : 'HOME',
          playerId: defender.id,
          playerName: `${defender.firstName} ${defender.lastName}`,
          description: `${defender.lastName}, tehlikeli atağı kritik bir müdahaleyle kesti!`,
          isKeyMoment: Math.random() < 0.28,
          pitchX: attackDirX,
          pitchY,
        });
      } else if (shooter) {
        if (attackingSide === 'HOME') homeShots += 1;
        else awayShots += 1;

        const leadClinicalMod = attLead >= 3 ? 0.68 : attLead === 2 ? 0.84 : 1.0;
        const effectiveShooting = shooter.attributes.shooting * getSlotFactor(attCtx, shooter);
        const gkSaveStat = gk ? defCtx.gkEffectiveRating : 70;
        const baseShotQuality =
          0.118 +
          (effectiveShooting - gkSaveStat) * 0.002 +
          Math.tanh((attCtx.attackPower - defCtx.defensePower) / 14) * 0.036;
        const goalThreshold = clamp(baseShotQuality * leadClinicalMod, 0.045, 0.215);

        if (attackingSide === 'HOME') homeXG += goalThreshold;
        else awayXG += goalThreshold;

        const outcomeRoll = Math.random();
        const saveThreshold = goalThreshold + clamp(0.31 + (gkSaveStat - 70) * 0.0038, 0.22, 0.43);
        const woodworkThreshold = saveThreshold + 0.038;

        if (outcomeRoll < goalThreshold) {
          if (attackingSide === 'HOME') {
            homeGoals += 1;
            homeOnTarget += 1;
          } else {
            awayGoals += 1;
            awayOnTarget += 1;
          }
          playerGoals[shooter.id] = (playerGoals[shooter.id] || 0) + 1;
          addRating(shooter.id, 1.15);
          if (assister) {
            playerAssists[assister.id] = (playerAssists[assister.id] || 0) + 1;
            addRating(assister.id, 0.65);
          }
          if (gk) addRating(gk.id, -0.2);

          events.push({
            id: nextId('ev'),
            minute,
            type: 'GOAL',
            teamSide: attackingSide,
            playerId: shooter.id,
            playerName: `${shooter.firstName} ${shooter.lastName}`,
            assistPlayerId: assister?.id,
            assistPlayerName: assister ? `${assister.firstName} ${assister.lastName}` : undefined,
            description: assister
              ? `GOOOL! ${assister.lastName} harika pası çıkardı, ${shooter.firstName} ${shooter.lastName} topu ağlara gönderdi!`
              : `GOOOL! ${shooter.firstName} ${shooter.lastName} ceza sahasından müthiş vurdu ve gol!`,
            isKeyMoment: true,
            pitchX: attackingSide === 'HOME' ? 95 : 5,
            pitchY: rand(42, 58),
          });
        } else if (outcomeRoll < saveThreshold && gk) {
          if (attackingSide === 'HOME') homeOnTarget += 1;
          else awayOnTarget += 1;
          if (Math.random() < 0.55) {
            if (attackingSide === 'HOME') homeCorners += 1;
            else awayCorners += 1;
          }
          addRating(gk.id, 0.45);
          addRating(shooter.id, 0.15);
          events.push({
            id: nextId('ev'),
            minute,
            type: 'SAVE',
            teamSide: attackingSide,
            playerId: shooter.id,
            playerName: `${shooter.firstName} ${shooter.lastName}`,
            assistPlayerId: gk.id,
            assistPlayerName: `${gk.firstName} ${gk.lastName}`,
            description: `${shooter.lastName} sert vurdu, kaleci ${gk.lastName} köşeden nefis çıkardı!`,
            isKeyMoment: true,
            pitchX: attackingSide === 'HOME' ? 93 : 7,
            pitchY: rand(40, 60),
          });
        } else if (outcomeRoll < woodworkThreshold) {
          events.push({
            id: nextId('ev'),
            minute,
            type: 'WOODWORK',
            teamSide: attackingSide,
            playerId: shooter.id,
            playerName: `${shooter.firstName} ${shooter.lastName}`,
            description: `DİREKTEN DÖNDÜ! ${shooter.lastName} gole çok yaklaştı, top direkten oyun alanına döndü!`,
            isKeyMoment: true,
            pitchX: attackingSide === 'HOME' ? 94 : 6,
            pitchY: rand(39, 61),
          });
        } else {
          events.push({
            id: nextId('ev'),
            minute,
            type: 'MISS',
            teamSide: attackingSide,
            playerId: shooter.id,
            playerName: `${shooter.firstName} ${shooter.lastName}`,
            description: `${shooter.lastName} uygun pozisyonda vuruşunu yaptı ancak top az farkla auta gitti.`,
            isKeyMoment: Math.random() < 0.38,
            pitchX: attackingSide === 'HOME' ? 90 : 10,
            pitchY,
          });
        }
      }
    }

    // Fouls, Cards, and Injuries
    const foulChance = 0.18 + (homeCtx.pressing + awayCtx.pressing) * 0.04;
    if (Math.random() < foulChance) {
      const foulSide: 'HOME' | 'AWAY' = Math.random() < 0.5 ? 'HOME' : 'AWAY';
      const ctx = foulSide === 'HOME' ? homeCtx : awayCtx;
      if (foulSide === 'HOME') homeFouls += 1;
      else awayFouls += 1;

      const candidate = pickWeighted(
        ctx.lineup.filter(
          (p) => (ctx.slotAssignments[p.id]?.assignedGroup ?? getPositionGroup(p.position)) !== 'KL' && !redCardedIds.has(p.id) && !injuredIds.has(p.id)
        ),
        (p) => {
          const g = ctx.slotAssignments[p.id]?.assignedGroup ?? getPositionGroup(p.position);
          return g === 'DEF' || p.position === 'MDO' ? 3 : 1;
        }
      );

      if (candidate) {
        const cardRoll = Math.random();
        if (cardRoll < 0.008) {
          // Direct Red Card
          redCardedIds.add(candidate.id);
          playerReds[candidate.id] = true;
          addRating(candidate.id, -1.5);
          if (foulSide === 'HOME') homeReds += 1;
          else awayReds += 1;
          events.push({
            id: nextId('ev'),
            minute,
            type: 'RED_CARD',
            teamSide: foulSide,
            playerId: candidate.id,
            playerName: `${candidate.firstName} ${candidate.lastName}`,
            description: `KIRMIZI KART! ${candidate.firstName} ${candidate.lastName} sert müdahale sonrası doğrudan kırmızı kartla oyun dışı!`,
            isKeyMoment: true,
            pitchX: rand(25, 75),
            pitchY: rand(20, 80),
          });
        } else if (cardRoll < 0.145) {
          if (cardedPlayerIds.has(candidate.id)) {
            redCardedIds.add(candidate.id);
            playerReds[candidate.id] = true;
            addRating(candidate.id, -1.2);
            if (foulSide === 'HOME') homeReds += 1;
            else awayReds += 1;
            events.push({
              id: nextId('ev'),
              minute,
              type: 'RED_CARD',
              teamSide: foulSide,
              playerId: candidate.id,
              playerName: `${candidate.firstName} ${candidate.lastName}`,
              description: `İKİNCİ SARI VE KIRMIZI KART! ${candidate.lastName} takımını 10 kişi bıraktı!`,
              isKeyMoment: true,
              pitchX: rand(25, 75),
              pitchY: rand(20, 80),
            });
          } else {
            cardedPlayerIds.add(candidate.id);
            playerYellows[candidate.id] = true;
            addRating(candidate.id, -0.35);
            if (foulSide === 'HOME') homeYellows += 1;
            else awayYellows += 1;
            events.push({
              id: nextId('ev'),
              minute,
              type: 'YELLOW_CARD',
              teamSide: foulSide,
              playerId: candidate.id,
              playerName: `${candidate.firstName} ${candidate.lastName}`,
              description: `${candidate.firstName} ${candidate.lastName} taktik faul nedeniyle sarı kart gördü.`,
              isKeyMoment: false,
              pitchX: rand(25, 75),
              pitchY: rand(20, 80),
            });
          }
        }
      }
    }

    // Rare Match Injury
    if (Math.random() < 0.0075) {
      const injSide: 'HOME' | 'AWAY' = Math.random() < 0.5 ? 'HOME' : 'AWAY';
      const ctx = injSide === 'HOME' ? homeCtx : awayCtx;
      const victim = pickWeighted(
        ctx.lineup.filter((p) => !injuredIds.has(p.id) && !redCardedIds.has(p.id)),
        (p) => (110 - p.attributes.stamina) + (110 - p.condition)
      );
      if (victim) {
        injuredIds.add(victim.id);
        const tmpl = INJURY_TYPES[randInt(0, INJURY_TYPES.length - 1)];
        const weeks = randInt(tmpl.minWeeks, tmpl.maxWeeks);
        injuriesCreated.push({
          playerId: victim.id,
          injury: { type: tmpl.name, weeksRemaining: weeks, totalWeeks: weeks },
        });
        events.push({
          id: nextId('ev'),
          minute,
          type: 'INJURY',
          teamSide: injSide,
          playerId: victim.id,
          playerName: `${victim.firstName} ${victim.lastName}`,
          description: `SAKATLIK! ${victim.firstName} ${victim.lastName} (${tmpl.name}) sakatlanarak oyuna devam edemedi (~${weeks} hafta).`,
          isKeyMoment: true,
          pitchX: rand(30, 70),
          pitchY: rand(20, 80),
        });
      }
    }
  }

  let penaltiesWinnerId: string | null = null;
  if (allowPenalties && homeGoals === awayGoals) {
    const homePenEdge = (homeCtx.attackPower + homeCtx.gkEffectiveRating) / 2;
    const awayPenEdge = (awayCtx.attackPower + awayCtx.gkEffectiveRating) / 2;
    const homeWinProb = clamp(0.5 + (homePenEdge - awayPenEdge) * 0.015, 0.35, 0.65);
    penaltiesWinnerId = Math.random() < homeWinProb ? homeClub.id : awayClub.id;
  }

  events.push({
    id: nextId('ev'),
    minute: 90,
    type: 'FULLTIME',
    teamSide: 'NEUTRAL',
    description: penaltiesWinnerId
      ? `Maç ${homeGoals}-${awayGoals} bitti. Penaltı atışları sonucunda kazanan: ${penaltiesWinnerId === homeClub.id ? homeClub.name : awayClub.name}!`
      : `Maç sona erdi! ${homeClub.name} ${homeGoals} - ${awayGoals} ${awayClub.name}.`,
    isKeyMoment: false,
    pitchX: 50,
    pitchY: 50,
  });

  // Compute Player Ratings
  const buildRatings = (ctx: TeamMatchContext, goalsFor: number, goalsAgainst: number): MatchPlayerRating[] => {
    const resultDelta = goalsFor > goalsAgainst ? 0.55 : goalsFor === goalsAgainst ? 0.1 : -0.35;
    const cleanSheetBonus = goalsAgainst === 0 ? 0.45 : 0;

    return ctx.lineup.map((p) => {
      const grp = ctx.slotAssignments[p.id]?.assignedGroup ?? getPositionGroup(p.position);
      const penalty = ctx.slotAssignments[p.id]?.penalty || 0;
      const outOfPosPenalty = penalty >= 10 ? -0.35 : penalty >= 5 ? -0.15 : 0;
      const cs = grp === 'KL' || grp === 'DEF' ? cleanSheetBonus : 0;
      const base = 6.3 + resultDelta + cs + outOfPosPenalty + (ratingBonus[p.id] || 0) + rand(-0.35, 0.45);
      const rating = Number(clamp(base, 4.0, 10.0).toFixed(1));
      return {
        playerId: p.id,
        name: `${p.firstName} ${p.lastName}`,
        position: p.position,
        clubId: ctx.club.id,
        rating,
        goals: playerGoals[p.id] || 0,
        assists: playerAssists[p.id] || 0,
        yellowCard: Boolean(playerYellows[p.id]),
        redCard: Boolean(playerReds[p.id]),
        injured: injuredIds.has(p.id),
      };
    });
  };

  const allRatings = [
    ...buildRatings(homeCtx, homeGoals, awayGoals),
    ...buildRatings(awayCtx, awayGoals, homeGoals),
  ];

  const sortedByRating = [...allRatings].sort((a, b) => b.rating - a.rating);
  const motmPlayerId = sortedByRating[0]?.playerId || homeCtx.lineup[0]?.id || '';

  return {
    homeGoals,
    awayGoals,
    penaltiesWinnerId,
    stats: {
      homePossession: homePoss,
      awayPossession: awayPoss,
      homeShots,
      awayShots,
      homeShotsOnTarget: homeOnTarget,
      awayShotsOnTarget: awayOnTarget,
      homeCorners,
      awayCorners,
      homeFouls,
      awayFouls,
      homeYellowCards: homeYellows,
      awayYellowCards: awayYellows,
      homeRedCards: homeReds,
      awayRedCards: awayReds,
      homeXG: Number(homeXG.toFixed(2)),
      awayXG: Number(awayXG.toFixed(2)),
    },
    events,
    playerRatings: allRatings,
    motmPlayerId,
    injuriesCreated,
  };
}

export function applyMatchOutcomeToState(
  fixture: MatchFixture,
  outcome: SimulatedMatchOutcome,
  playersMap: Record<string, Player>,
  standingsMap?: Record<string, ClubStanding>
): MatchFixture {
  // Update player season stats, condition, cards, injuries
  for (const pr of outcome.playerRatings) {
    const p = playersMap[pr.playerId];
    if (!p) continue;
    p.seasonStats.appearances += 1;
    p.seasonStats.goals += pr.goals;
    p.seasonStats.assists += pr.assists;
    p.seasonStats.minutesPlayed += pr.redCard || pr.injured ? 60 : 90;
    p.seasonStats.totalRating += pr.rating;
    p.seasonStats.ratedMatches += 1;

    const matchGoalsAgainst = pr.clubId === fixture.homeClubId ? outcome.awayGoals : outcome.homeGoals;
    if (p.position === 'KL' && matchGoalsAgainst === 0) {
      p.seasonStats.cleanSheets += 1;
    }

    if (pr.yellowCard) {
      p.seasonStats.yellowCards += 1;
      p.yellowCardAccumulation += 1;
      if (p.yellowCardAccumulation >= 4) {
        p.yellowCardAccumulation = 0;
        p.suspensionMatches += 1;
      }
    }
    if (pr.redCard) {
      p.seasonStats.redCards += 1;
      p.suspensionMatches += 1;
    }

    // Condition drain from playing
    p.condition = clamp(p.condition - randInt(8, 15), 52, 100);
    // Morale update
    const teamGoals = pr.clubId === fixture.homeClubId ? outcome.homeGoals : outcome.awayGoals;
    if (teamGoals > matchGoalsAgainst) p.morale = clamp(p.morale + 2, 35, 100);
    else if (teamGoals < matchGoalsAgainst) p.morale = clamp(p.morale - 2, 35, 100);
  }

  for (const inj of outcome.injuriesCreated) {
    const p = playersMap[inj.playerId];
    if (p) {
      p.injury = inj.injury;
    }
  }

  // Update standings if provided
  if (standingsMap) {
    const h = standingsMap[fixture.homeClubId];
    const a = standingsMap[fixture.awayClubId];
    if (h && a) {
      h.played += 1;
      a.played += 1;
      h.goalsFor += outcome.homeGoals;
      h.goalsAgainst += outcome.awayGoals;
      a.goalsFor += outcome.awayGoals;
      a.goalsAgainst += outcome.homeGoals;

      if (outcome.homeGoals > outcome.awayGoals) {
        h.won += 1;
        h.points += 3;
        a.lost += 1;
        h.form = [...h.form.slice(-4), 'G'];
        a.form = [...a.form.slice(-4), 'M'];
      } else if (outcome.homeGoals < outcome.awayGoals) {
        a.won += 1;
        a.points += 3;
        h.lost += 1;
        h.form = [...h.form.slice(-4), 'M'];
        a.form = [...a.form.slice(-4), 'G'];
      } else {
        h.drawn += 1;
        a.drawn += 1;
        h.points += 1;
        a.points += 1;
        h.form = [...h.form.slice(-4), 'B'];
        a.form = [...a.form.slice(-4), 'B'];
      }
    }
  }

  return {
    ...fixture,
    played: true,
    homeGoals: outcome.homeGoals,
    awayGoals: outcome.awayGoals,
    penaltiesWinnerId: outcome.penaltiesWinnerId ?? null,
    stats: outcome.stats,
    events: outcome.events,
    playerRatings: outcome.playerRatings,
    motmPlayerId: outcome.motmPlayerId,
  };
}

/**
 * Sorts standings using: Points -> Head-to-head (ikili averaj) -> Overall GD -> Goals Scored.
 */
export function sortStandingsWithHeadToHead(
  standings: ClubStanding[],
  fixtures: MatchFixture[]
): ClubStanding[] {
  const h2hPoints = (clubA: string, clubB: string): { ptsA: number; ptsB: number; gdA: number; gdB: number } => {
    let ptsA = 0, ptsB = 0, gfA = 0, gfB = 0;
    for (const f of fixtures) {
      if (!f.played || f.homeGoals === null || f.awayGoals === null) continue;
      if (f.homeClubId === clubA && f.awayClubId === clubB) {
        gfA += f.homeGoals;
        gfB += f.awayGoals;
        if (f.homeGoals > f.awayGoals) ptsA += 3;
        else if (f.homeGoals < f.awayGoals) ptsB += 3;
        else { ptsA += 1; ptsB += 1; }
      } else if (f.homeClubId === clubB && f.awayClubId === clubA) {
        gfB += f.homeGoals;
        gfA += f.awayGoals;
        if (f.homeGoals > f.awayGoals) ptsB += 3;
        else if (f.homeGoals < f.awayGoals) ptsA += 3;
        else { ptsA += 1; ptsB += 1; }
      }
    }
    return { ptsA, ptsB, gdA: gfA - gfB, gdB: gfB - gfA };
  };

  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;

    // Head-to-head tiebreaker (ikili averaj)
    const h2h = h2hPoints(a.clubId, b.clubId);
    if (h2h.ptsB !== h2h.ptsA) return h2h.ptsB - h2h.ptsA;
    if (h2h.gdB !== h2h.gdA) return h2h.gdB - h2h.gdA;

    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return b.won - a.won;
  });
}
