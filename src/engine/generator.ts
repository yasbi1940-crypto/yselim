import { EUROPEAN_LEAGUES_DATA, ClubSeed, LeagueSeed } from '../data/leaguesAndClubs';
import { COUNTRY_NAME_POOLS, REAL_PLAYERS_SEED, RealPlayerSeed } from '../data/realPlayers';
import {
  CareerState,
  Club,
  ClubStanding,
  EuropeanCup,
  EuropeanCupId,
  League,
  MatchFixture,
  Player,
  PlayerAttributes,
  Position,
} from '../types/game';
import { chooseSmartAITactics } from './tactics';

let uidCounter = 1;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}_${Math.floor(Math.random() * 1000)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function computePerformanceMultiplier(player: Pick<Player, 'position' | 'seasonStats'>): number {
  const { ratedMatches, totalRating, goals, assists, appearances } = player.seasonStats;
  if (ratedMatches < 4) return 1.0;
  const avg = totalRating / ratedMatches;
  const ratingDelta = (avg - 6.65) * 0.14;
  const contribPerMatch =
    player.position === 'KL' ? 0 : (goals + assists * 0.7) / Math.max(1, appearances);
  const contribDelta = Math.min(0.1, contribPerMatch * 0.12);
  return Math.max(0.88, Math.min(1.22, 1 + ratingDelta + contribDelta));
}

export function computeMarketValue(
  overall: number,
  potential: number,
  age: number,
  position: Position = 'MO',
  contractYears = 3,
  leagueTier = 1,
  performanceFactor = 1.0
): number {
  const base =
    overall >= 55
      ? 115_000 * Math.pow(1.215, overall - 55)
      : Math.max(40_000, 115_000 * Math.pow(1.14, overall - 55));

  const posFactorMap: Record<Position, number> = {
    SNT: 1.14,
    SĞK: 1.1,
    SLK: 1.1,
    MOO: 1.1,
    MO: 1.0,
    MDO: 1.0,
    SLB: 0.95,
    SĞB: 0.95,
    STP: 0.92,
    KL: 0.74,
  };
  const posFactor = posFactorMap[position] ?? 1.0;

  let ageFactor = 1.0;
  if (age <= 19) ageFactor = 1.24;
  else if (age <= 22) ageFactor = 1.2;
  else if (age <= 25) ageFactor = 1.12;
  else if (age <= 27) ageFactor = 1.04;
  else if (age <= 29) ageFactor = 0.92;
  else if (age <= 31) ageFactor = 0.76;
  else if (age <= 33) ageFactor = 0.54;
  else if (age <= 35) ageFactor = 0.34;
  else ageFactor = 0.18;

  const potGap = Math.max(0, potential - overall);
  const agePotWeight = age <= 19 ? 0.045 : age <= 22 ? 0.036 : age <= 26 ? 0.022 : 0;
  const potFactor = 1 + Math.min(0.85, potGap * agePotWeight);

  const contractFactor =
    contractYears <= 1
      ? 0.84
      : contractYears === 2
        ? 0.94
        : contractYears === 3
          ? 1.0
          : contractYears === 4
            ? 1.05
            : 1.08;

  const leagueFactor =
    leagueTier <= 1 ? 1.05 : leagueTier === 2 ? 0.98 : leagueTier === 3 ? 0.92 : 0.86;

  const raw = Math.min(
    220_000_000,
    base * posFactor * ageFactor * potFactor * contractFactor * leagueFactor * performanceFactor
  );

  if (raw < 1_000_000) {
    return Math.max(75_000, Math.round(raw / 25_000) * 25_000);
  }
  if (raw < 10_000_000) {
    return Math.round(raw / 100_000) * 100_000;
  }
  if (raw < 50_000_000) {
    return Math.round(raw / 250_000) * 250_000;
  }
  return Math.round(raw / 500_000) * 500_000;
}

export function computePlayerMarketValue(player: Player, leagueTier = 1): number {
  return computeMarketValue(
    player.overall,
    player.potential,
    player.age,
    player.position,
    player.contractYears,
    leagueTier,
    computePerformanceMultiplier(player)
  );
}

export function computeAnnualWage(overall: number, clubReputation: number): number {
  const tierFactor = clubReputation >= 86 ? 1.25 : clubReputation >= 78 ? 0.95 : 0.72;
  const base = Math.pow(Math.max(1, overall - 50), 2.18) * 1_650 * tierFactor;
  return Math.max(50_000, Math.round(base / 10_000) * 10_000);
}

export function generateAttributesForPosition(position: Position, overall: number): PlayerAttributes {
  const jitter = () => randInt(-5, 5);
  const o = overall;

  if (position === 'KL') {
    return {
      pace: clamp(o - 25 + jitter(), 30, 82),
      shooting: clamp(o - 36 + jitter(), 20, 65),
      passing: clamp(o - 14 + jitter(), 40, 88),
      dribbling: clamp(o - 28 + jitter(), 28, 74),
      defending: clamp(o - 26 + jitter(), 30, 75),
      physical: clamp(o - 4 + jitter(), 48, 92),
      stamina: clamp(o - 12 + jitter(), 45, 88),
      goalkeeping: clamp(o + randInt(0, 4), 52, 96),
    };
  }
  if (position === 'STP') {
    return {
      pace: clamp(o - 6 + jitter(), 42, 92),
      shooting: clamp(o - 24 + jitter(), 30, 76),
      passing: clamp(o - 8 + jitter(), 44, 88),
      dribbling: clamp(o - 14 + jitter(), 38, 84),
      defending: clamp(o + 4 + jitter(), 52, 96),
      physical: clamp(o + 5 + jitter(), 54, 96),
      stamina: clamp(o - 1 + jitter(), 50, 94),
      goalkeeping: randInt(8, 18),
    };
  }
  if (position === 'SLB' || position === 'SĞB') {
    return {
      pace: clamp(o + 5 + jitter(), 54, 97),
      shooting: clamp(o - 15 + jitter(), 36, 84),
      passing: clamp(o - 2 + jitter(), 48, 92),
      dribbling: clamp(o - 3 + jitter(), 48, 90),
      defending: clamp(o - 1 + jitter(), 50, 91),
      physical: clamp(o - 4 + jitter(), 48, 90),
      stamina: clamp(o + 5 + jitter(), 56, 97),
      goalkeeping: randInt(8, 18),
    };
  }
  if (position === 'MDO') {
    return {
      pace: clamp(o - 5 + jitter(), 45, 90),
      shooting: clamp(o - 10 + jitter(), 40, 86),
      passing: clamp(o + 2 + jitter(), 52, 95),
      dribbling: clamp(o - 4 + jitter(), 48, 90),
      defending: clamp(o + 3 + jitter(), 52, 94),
      physical: clamp(o + 2 + jitter(), 52, 94),
      stamina: clamp(o + 4 + jitter(), 55, 96),
      goalkeeping: randInt(8, 18),
    };
  }
  if (position === 'MO') {
    return {
      pace: clamp(o - 2 + jitter(), 48, 92),
      shooting: clamp(o - 5 + jitter(), 46, 90),
      passing: clamp(o + 4 + jitter(), 54, 96),
      dribbling: clamp(o + 2 + jitter(), 52, 94),
      defending: clamp(o - 6 + jitter(), 42, 88),
      physical: clamp(o - 3 + jitter(), 48, 90),
      stamina: clamp(o + 3 + jitter(), 54, 96),
      goalkeeping: randInt(8, 18),
    };
  }
  if (position === 'MOO') {
    return {
      pace: clamp(o + jitter(), 50, 94),
      shooting: clamp(o + 1 + jitter(), 52, 94),
      passing: clamp(o + 5 + jitter(), 55, 97),
      dribbling: clamp(o + 5 + jitter(), 56, 97),
      defending: clamp(o - 20 + jitter(), 28, 76),
      physical: clamp(o - 8 + jitter(), 42, 85),
      stamina: clamp(o - 2 + jitter(), 50, 92),
      goalkeeping: randInt(8, 18),
    };
  }
  if (position === 'SLK' || position === 'SĞK') {
    return {
      pace: clamp(o + 6 + jitter(), 58, 98),
      shooting: clamp(o - 1 + jitter(), 50, 93),
      passing: clamp(o - 1 + jitter(), 50, 93),
      dribbling: clamp(o + 5 + jitter(), 56, 97),
      defending: clamp(o - 22 + jitter(), 26, 74),
      physical: clamp(o - 7 + jitter(), 44, 86),
      stamina: clamp(o + jitter(), 52, 94),
      goalkeeping: randInt(8, 18),
    };
  }
  // SNT
  return {
    pace: clamp(o + 2 + jitter(), 52, 96),
    shooting: clamp(o + 6 + jitter(), 56, 98),
    passing: clamp(o - 8 + jitter(), 44, 88),
    dribbling: clamp(o + 1 + jitter(), 50, 94),
    defending: clamp(o - 26 + jitter(), 24, 68),
    physical: clamp(o + 2 + jitter(), 50, 94),
    stamina: clamp(o - 3 + jitter(), 50, 92),
    goalkeeping: randInt(8, 18),
  };
}

function buildBirthDate(age: number, seasonYear: number): string {
  const year = seasonYear - age;
  const month = String(randInt(1, 12)).padStart(2, '0');
  const day = String(randInt(1, 28)).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createRealPlayer(
  seed: RealPlayerSeed,
  clubReputation: number,
  seasonYear: number,
  leagueTier = 1
): Player {
  const age = Math.max(16, seasonYear - seed.birthYear);
  const attributes = generateAttributesForPosition(seed.position, seed.overall);
  const contractYears = randInt(2, 4);
  return {
    id: nextId('pl'),
    firstName: seed.firstName,
    lastName: seed.lastName,
    age,
    birthDate: buildBirthDate(age, seasonYear),
    nationality: seed.nationality,
    position: seed.position,
    overall: seed.overall,
    potential: Math.max(seed.overall, seed.potential),
    marketValue: computeMarketValue(
      seed.overall,
      Math.max(seed.overall, seed.potential),
      age,
      seed.position,
      contractYears,
      leagueTier
    ),
    annualWage: computeAnnualWage(seed.overall, clubReputation),
    contractYears,
    shirtNumber: seed.shirtNumber,
    attributes,
    condition: randInt(91, 100),
    morale: randInt(72, 90),
    isTransferListed: false,
    isLoanListed: false,
    isRealPlayer: true,
    injury: null,
    suspensionMatches: 0,
    yellowCardAccumulation: 0,
    loanInfo: null,
    trainingFocus: 'BALANCED',
    lastSeasonOverall: seed.overall,
    seasonStats: {
      appearances: 0,
      goals: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      cleanSheets: 0,
      totalRating: 0,
      ratedMatches: 0,
      minutesPlayed: 0,
    },
  };
}

export function createGeneratedPlayer(
  countryCode: string,
  clubReputation: number,
  position: Position,
  seasonYear: number,
  shirtNumber: number,
  isYouthProspect = false,
  leagueTier = 2
): Player {
  const poolKeys = Object.keys(COUNTRY_NAME_POOLS);
  // 70% domestic, 30% foreign European/international variety
  const chosenPoolKey =
    Math.random() < 0.72 || isYouthProspect
      ? countryCode
      : poolKeys[randInt(0, poolKeys.length - 1)];
  const pool = COUNTRY_NAME_POOLS[chosenPoolKey] || COUNTRY_NAME_POOLS.TR;
  const firstName = pool.firstNames[randInt(0, pool.firstNames.length - 1)];
  const lastName = pool.lastNames[randInt(0, pool.lastNames.length - 1)];

  const age = isYouthProspect ? randInt(16, 18) : randInt(19, 32);
  const baseOverall = isYouthProspect
    ? clamp(clubReputation - randInt(14, 24), 48, 71)
    : clamp(clubReputation - randInt(-1, 13), 48, 86);
  const potential = isYouthProspect
    ? clamp(baseOverall + randInt(12, 24), 68, 92)
    : age <= 23
      ? clamp(baseOverall + randInt(3, 11), baseOverall, 90)
      : baseOverall;
  const contractYears = randInt(1, 5);

  return {
    id: nextId('pl'),
    firstName,
    lastName,
    age,
    birthDate: buildBirthDate(age, seasonYear),
    nationality: pool.nationality,
    position,
    overall: baseOverall,
    potential,
    marketValue: computeMarketValue(baseOverall, potential, age, position, contractYears, leagueTier),
    annualWage: computeAnnualWage(baseOverall, clubReputation),
    contractYears,
    shirtNumber,
    attributes: generateAttributesForPosition(position, baseOverall),
    condition: randInt(88, 100),
    morale: randInt(66, 86),
    isTransferListed: false,
    isLoanListed: false,
    isRealPlayer: false,
    injury: null,
    suspensionMatches: 0,
    yellowCardAccumulation: 0,
    loanInfo: null,
    trainingFocus: isYouthProspect ? 'TECHNICAL' : 'BALANCED',
    lastSeasonOverall: baseOverall,
    seasonStats: {
      appearances: 0,
      goals: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      cleanSheets: 0,
      totalRating: 0,
      ratedMatches: 0,
      minutesPlayed: 0,
    },
  };
}

const SQUAD_TEMPLATE_POSITIONS: Position[] = [
  'KL', 'KL',
  'STP', 'STP', 'STP', 'STP', 'SLB', 'SLB', 'SĞB', 'SĞB',
  'MDO', 'MDO', 'MO', 'MO', 'MO', 'MOO',
  'SLK', 'SLK', 'SĞK', 'SĞK', 'SNT', 'SNT',
];

function populateClubSquad(
  clubSeed: ClubSeed,
  countryCode: string,
  seasonYear: number,
  leagueTier: number,
  playersRecord: Record<string, Player>
): string[] {
  const realSeeds = REAL_PLAYERS_SEED.filter((r) => r.clubId === clubSeed.id);
  const clubPlayers: Player[] = [];
  const usedNumbers = new Set<number>();

  for (const rs of realSeeds) {
    const p = createRealPlayer(rs, clubSeed.reputation, seasonYear, leagueTier);
    usedNumbers.add(p.shirtNumber);
    clubPlayers.push(p);
  }

  // Count how many of each position we already have
  const needed = [...SQUAD_TEMPLATE_POSITIONS];
  for (const existing of clubPlayers) {
    const idx = needed.indexOf(existing.position);
    if (idx !== -1) needed.splice(idx, 1);
  }

  // Ensure at least 22 players
  let numCursor = 1;
  const pickShirtNumber = () => {
    while (usedNumbers.has(numCursor)) numCursor += 1;
    usedNumbers.add(numCursor);
    return numCursor;
  };

  needed.forEach((pos, idx) => {
    const isYouth = idx >= needed.length - 3;
    const gp = createGeneratedPlayer(
      countryCode,
      clubSeed.reputation,
      pos,
      seasonYear,
      pickShirtNumber(),
      isYouth,
      leagueTier
    );
    clubPlayers.push(gp);
  });

  // Top up to minimum 22 if real players exceeded template positions in one role
  const extraPositions: Position[] = ['STP', 'MO', 'SNT', 'SLB', 'SĞB'];
  let extraIdx = 0;
  while (clubPlayers.length < 22) {
    const pos = extraPositions[extraIdx % extraPositions.length];
    extraIdx += 1;
    clubPlayers.push(
      createGeneratedPlayer(countryCode, clubSeed.reputation, pos, seasonYear, pickShirtNumber(), true, leagueTier)
    );
  }

  for (const p of clubPlayers) {
    playersRecord[p.id] = p;
  }

  return clubPlayers.map((p) => p.id);
}

export function createInitialStanding(clubId: string): ClubStanding {
  return {
    clubId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
    form: [],
  };
}

/**
 * Generates a 30-round double round-robin fixture schedule for 16 teams using circle method.
 */
export function generateLeagueSchedule(leagueId: string, clubIds: string[]): MatchFixture[] {
  const n = clubIds.length; // 16
  const teams = [...clubIds];
  // Shuffle lightly so each season has fresh fixture order
  for (let i = teams.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [teams[i], teams[j]] = [teams[j], teams[i]];
  }

  const firstHalfRounds: [string, string][][] = [];
  const fixed = teams[0];
  const rotating = teams.slice(1);

  for (let r = 0; r < n - 1; r++) {
    const roundPairs: [string, string][] = [];
    const currentOrder = [fixed, ...rotating];
    for (let i = 0; i < n / 2; i++) {
      const t1 = currentOrder[i];
      const t2 = currentOrder[n - 1 - i];
      if ((r + i) % 2 === 0) {
        roundPairs.push([t1, t2]);
      } else {
        roundPairs.push([t2, t1]);
      }
    }
    firstHalfRounds.push(roundPairs);
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  const fixtures: MatchFixture[] = [];
  // Rounds 1..15
  firstHalfRounds.forEach((pairs, rIdx) => {
    const round = rIdx + 1;
    pairs.forEach(([home, away]) => {
      fixtures.push({
        id: nextId('fx'),
        competitionType: 'LEAGUE',
        competitionId: leagueId,
        round,
        roundLabel: `${round}. Hafta`,
        homeClubId: home,
        awayClubId: away,
        played: false,
        homeGoals: null,
        awayGoals: null,
      });
    });
  });

  // Rounds 16..30 (reverse home/away)
  firstHalfRounds.forEach((pairs, rIdx) => {
    const round = n - 1 + rIdx + 1;
    pairs.forEach(([home, away]) => {
      fixtures.push({
        id: nextId('fx'),
        competitionType: 'LEAGUE',
        competitionId: leagueId,
        round,
        roundLabel: `${round}. Hafta`,
        homeClubId: away,
        awayClubId: home,
        played: false,
        homeGoals: null,
        awayGoals: null,
      });
    });
  });

  return fixtures;
}

export function createEuropeanCupsForSeason(
  leagues: Record<string, League>,
  clubs: Record<string, Club>,
  previousOrderByLeague?: Record<string, string[]>
): Record<EuropeanCupId, EuropeanCup> {
  const uclIds: string[] = [];
  const uelIds: string[] = [];
  const ueclIds: string[] = [];

  const leagueList = Object.values(leagues);
  for (const league of leagueList) {
    const ordered = previousOrderByLeague?.[league.id]
      ? [...previousOrderByLeague[league.id]]
      : [...league.clubIds].sort((a, b) => (clubs[b]?.reputation || 0) - (clubs[a]?.reputation || 0));

    let idx = 0;
    for (let i = 0; i < league.uclSpots && idx < ordered.length; i++, idx++) {
      uclIds.push(ordered[idx]);
    }
    for (let i = 0; i < league.uelSpots && idx < ordered.length; i++, idx++) {
      uelIds.push(ordered[idx]);
    }
    for (let i = 0; i < league.ueclSpots && idx < ordered.length; i++, idx++) {
      ueclIds.push(ordered[idx]);
    }
  }

  // Fill each cup cleanly to 36 clubs using highest remaining reputation clubs
  const allByRep = Object.values(clubs)
    .filter((c) => !c.isReserveTier)
    .sort((a, b) => b.reputation - a.reputation)
    .map((c) => c.id);

  const taken = new Set<string>([...uclIds, ...uelIds, ...ueclIds]);
  const fillTo36 = (arr: string[]) => {
    for (const cid of allByRep) {
      if (arr.length >= 36) break;
      if (!taken.has(cid)) {
        arr.push(cid);
        taken.add(cid);
      }
    }
    return arr.slice(0, 36);
  };

  const finalUcl = fillTo36(uclIds);
  const finalUel = fillTo36(uelIds);
  const finalUecl = fillTo36(ueclIds);

  const buildCup = (id: EuropeanCupId, name: string, shortName: string, participants: string[], leaguePhaseRounds: number): EuropeanCup => {
    const standings: Record<string, ClubStanding> = {};
    participants.forEach((cid) => {
      standings[cid] = createInitialStanding(cid);
    });

    // Generate Swiss-style league phase pairings (18 matches per round, no duplicate pairs)
    const fixtures: MatchFixture[] = [];
    const n = participants.length; // 36
    const rotated = [...participants];
    for (let r = 1; r <= leaguePhaseRounds; r++) {
      // Pair i with n - 1 - i using rotating circle
      const fixed = rotated[0];
      const rest = rotated.slice(1);
      const order = [fixed, ...rest];
      for (let i = 0; i < n / 2; i++) {
        const c1 = order[i];
        const c2 = order[n - 1 - i];
        const home = (r + i) % 2 === 0 ? c1 : c2;
        const away = home === c1 ? c2 : c1;
        fixtures.push({
          id: nextId('eu'),
          competitionType: id,
          competitionId: id,
          round: r,
          roundLabel: `Lig Aşaması · ${r}. Maç`,
          homeClubId: home,
          awayClubId: away,
          played: false,
          homeGoals: null,
          awayGoals: null,
        });
      }
      const last = rest.pop()!;
      rotated.splice(1, rest.length, last, ...rest);
    }

    return {
      id,
      name,
      shortName,
      stage: 'LEAGUE_PHASE',
      participantClubIds: participants,
      standings,
      fixtures,
      championClubId: null,
    };
  };

  return {
    UCL: buildCup('UCL', 'UEFA Şampiyonlar Ligi', 'Şampiyonlar Ligi', finalUcl, 8),
    UEL: buildCup('UEL', 'UEFA Avrupa Ligi', 'Avrupa Ligi', finalUel, 8),
    UECL: buildCup('UECL', 'UEFA Konferans Ligi', 'Konferans Ligi', finalUecl, 6),
  };
}

export function createNewCareerWorld(
  managerName: string,
  managerNationality: string,
  managerAge: number,
  selectedClubId: string
): CareerState {
  const seasonYear = 2026;
  const leagues: Record<string, League> = {};
  const clubs: Record<string, Club> = {};
  const players: Record<string, Player> = {};
  const leagueStandings: Record<string, Record<string, ClubStanding>> = {};
  const leagueFixtures: Record<string, MatchFixture[]> = {};

  const createClubEntity = (seed: ClubSeed, leagueSeed: LeagueSeed, isReserve: boolean): Club => {
    const playerIds = populateClubSquad(seed, leagueSeed.countryCode, seasonYear, leagueSeed.tier, players);
    const clubPlayers = playerIds.map((pid) => players[pid]);
    const totalAnnualWages = clubPlayers.reduce((sum, p) => sum + p.annualWage, 0);
    const tierMultiplier =
      leagueSeed.tier === 1 ? 58_000 : leagueSeed.tier === 2 ? 36_000 : leagueSeed.tier === 3 ? 22_000 : 14_000;
    const transferBudget = Math.round(
      Math.pow(Math.max(1, seed.reputation - 52), 2.15) * (isReserve ? tierMultiplier * 0.45 : tierMultiplier)
    );
    const sponsorIncome = Math.round(seed.reputation * 115_000 + totalAnnualWages * 0.45);
    const startingBalance = Math.round(transferBudget * 1.55 + seed.stadiumCapacity * 300 + totalAnnualWages * 0.55);

    return {
      id: seed.id,
      name: seed.name,
      shortName: seed.shortName,
      leagueId: leagueSeed.id,
      countryCode: leagueSeed.countryCode,
      stadiumName: seed.stadiumName,
      stadiumCapacity: seed.stadiumCapacity,
      reputation: seed.reputation,
      colors: seed.colors,
      finances: {
        balance: startingBalance,
        transferBudget,
        wageBudget: Math.round(totalAnnualWages * 1.22),
        seasonTicketIncome: 0,
        seasonSponsorIncome: sponsorIncome,
        seasonTransferIncome: 0,
        seasonTransferExpense: 0,
        seasonWageExpense: totalAnnualWages,
        seasonPrizeIncome: 0,
      },
      tactics: chooseSmartAITactics(seed.id, seed.reputation, clubPlayers),
      playerIds,
      isReserveTier: isReserve,
    };
  };

  for (const ls of EUROPEAN_LEAGUES_DATA) {
    const activeIds: string[] = [];
    const reserveIds: string[] = [];

    for (const cs of ls.clubs) {
      const club = createClubEntity(cs, ls, false);
      clubs[club.id] = club;
      activeIds.push(club.id);
    }

    for (const rcs of ls.reserveClubs) {
      const rClub = createClubEntity(rcs, ls, true);
      clubs[rClub.id] = rClub;
      reserveIds.push(rClub.id);
    }

    leagues[ls.id] = {
      id: ls.id,
      name: ls.name,
      country: ls.country,
      countryCode: ls.countryCode,
      flag: ls.flag,
      tier: ls.tier,
      reputation: ls.reputation,
      clubIds: activeIds,
      reserveClubIds: reserveIds,
      prizePoolBase: ls.prizePoolBase,
      uclSpots: ls.uclSpots,
      uelSpots: ls.uelSpots,
      ueclSpots: ls.ueclSpots,
      relegationSpots: ls.relegationSpots,
    };

    const standingsMap: Record<string, ClubStanding> = {};
    activeIds.forEach((cid) => {
      standingsMap[cid] = createInitialStanding(cid);
    });
    leagueStandings[ls.id] = standingsMap;
    leagueFixtures[ls.id] = generateLeagueSchedule(ls.id, activeIds);
  }

  // Seed initial transfer & loan listings across AI clubs (including lower-rated & young players)
  for (const club of Object.values(clubs)) {
    if (club.id === selectedClubId) continue;
    const sortedByOvr = club.playerIds
      .map((pid) => players[pid])
      .filter(Boolean)
      .sort((a, b) => a.overall - b.overall);

    // List 2-3 lower-rated / bench players for transfer so affordable & low-OVR players appear in Transfer List
    let listedCount = 0;
    for (const p of sortedByOvr) {
      if (listedCount >= 3) break;
      if (p.position === 'KL' && sortedByOvr.filter((x) => x.position === 'KL').length <= 1) continue;
      if (p.age <= 21 && p.potential - p.overall >= 8 && Math.random() < 0.65) {
        p.isLoanListed = true;
        listedCount += 1;
      } else if (p.overall <= club.reputation - 3 && Math.random() < 0.72) {
        p.isTransferListed = true;
        p.askingPrice = p.marketValue;
        listedCount += 1;
      }
    }
  }

  const europeanCups = createEuropeanCupsForSeason(leagues, clubs);
  const userClub = clubs[selectedClubId];
  const userLeague = leagues[userClub.leagueId];

  // Start reputation modestly scaled to chosen club
  const startRep = clamp(Math.round(userClub.reputation * 0.65), 40, 68);

  return {
    saveId: nextId('save'),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    season: seasonYear,
    currentWeek: 1,
    userClubId: selectedClubId,
    manager: {
      name: managerName.trim() || 'Teknik Direktör',
      nationality: managerNationality || 'Türkiye',
      age: managerAge || 38,
      reputation: startRep,
      matchesManaged: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      trophies: [],
      history: [],
    },
    leagues,
    clubs,
    players,
    leagueStandings,
    leagueFixtures,
    europeanCups,
    incomingOffers: [],
    outgoingOffers: [],
    transferHistory: [],
    financeLedger: [
      {
        id: nextId('fin'),
        week: 1,
        season: seasonYear,
        category: 'MAAS',
        description: `${seasonYear} sezonu yıllık takım maaş ödemesi`,
        amount: -userClub.finances.seasonWageExpense,
      },
      {
        id: nextId('fin'),
        week: 1,
        season: seasonYear,
        category: 'SPONSOR',
        description: 'Sezon başı ana sponsorluk anlaşması',
        amount: userClub.finances.seasonSponsorIncome,
      },
    ],
    news: [
      {
        id: nextId('news'),
        week: 1,
        season: seasonYear,
        title: `${userClub.name} ile Yeni Dönem Başladı`,
        body: `${managerName.trim() || 'Teknik Direktör'}, ${userLeague.country} ${userLeague.name} ekiplerinden ${userClub.name} takımının başına geçti. Transfer dönemi 7. hafta sonuna kadar açık.`,
        category: 'KULUP',
        isRead: false,
      },
    ],
    activeMatchId: null,
    seasonEnded: false,
    seasonEndSummary: null,
    wageModel: 'ANNUAL',
  };
}
