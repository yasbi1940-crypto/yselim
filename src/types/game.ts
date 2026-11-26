export type Position =
  | 'KL'
  | 'STP'
  | 'SLB'
  | 'SĞB'
  | 'MDO'
  | 'MO'
  | 'MOO'
  | 'SLK'
  | 'SĞK'
  | 'SNT';

export type PositionGroup = 'KL' | 'DEF' | 'ORT' | 'FOR';

export type FormationId = '4-3-3' | '4-2-3-1' | '4-4-2' | '3-5-2' | '3-4-3' | '5-3-2';

export type PlayStyleId =
  | 'PAS_OYUNU'
  | 'KONTRA_ATAK'
  | 'KANAT_OYUNU'
  | 'YUKSEK_PRES'
  | 'SAVUNMA_AGIRLIKLI'
  | 'TOPA_SAHIP_OLMA';

export type ScreenId =
  | 'MAIN_MENU'
  | 'NEW_CAREER'
  | 'LEAGUE_SELECT'
  | 'CLUB_SELECT'
  | 'CLUB_HOME'
  | 'SQUAD'
  | 'TACTICS'
  | 'TRANSFERS'
  | 'MARKET_TRANSFERS'
  | 'OPPONENT_ANALYSIS'
  | 'LEAGUE_TABLE'
  | 'FIXTURES'
  | 'MATCH_SIM'
  | 'EUROPEAN_CUPS'
  | 'FINANCE'
  | 'MANAGER_PROFILE'
  | 'SEASON_END';

export type EuropeanCupId = 'UCL' | 'UEL' | 'UECL';

export interface PlayerAttributes {
  pace: number;        // Hız
  shooting: number;    // Şut
  passing: number;     // Pas
  dribbling: number;   // Dripling
  defending: number;   // Savunma
  physical: number;    // Fizik
  stamina: number;     // Dayanıklılık
  goalkeeping: number; // Kalecilik
}

export interface PlayerInjury {
  type: string;
  weeksRemaining: number;
  totalWeeks: number;
}

export interface LoanInfo {
  fromClubId: string;
  toClubId: string;
  weeksRemaining: number;
  optionToBuyFee: number | null; // Satın alma opsiyonu (EUR)
  wageSharePct: number; // 0-100
}

export interface PlayerSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  cleanSheets: number;
  totalRating: number;
  ratedMatches: number;
  minutesPlayed: number;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  birthDate: string; // YYYY-MM-DD
  nationality: string;
  position: Position;
  overall: number;
  potential: number;
  marketValue: number; // EUR
  annualWage: number;  // EUR (Yıllık maaş)
  contractYears: number;
  shirtNumber: number;
  attributes: PlayerAttributes;
  condition: number;   // 0-100
  morale: number;      // 0-100
  isTransferListed: boolean;
  isLoanListed: boolean;
  isRealPlayer: boolean;
  injury: PlayerInjury | null;
  suspensionMatches: number;
  yellowCardAccumulation: number;
  loanInfo: LoanInfo | null;
  seasonStats: PlayerSeasonStats;
  trainingFocus: 'BALANCED' | 'ATTACK' | 'DEFENSE' | 'PHYSICAL' | 'TECHNICAL';
  lastSeasonOverall?: number;
  askingPrice?: number;
  lastOfferedWeek?: number;
}

export interface PitchCoordinate {
  x: number; // 0..100 (left to right on horizontal or width on vertical)
  y: number; // 0..100 (0 = opponent goal, 100 = own goal)
}

export interface ClubTactics {
  formation: FormationId;
  playStyle: PlayStyleId;
  lineupIds: string[]; // 11 player IDs matching formation slots
  benchIds: string[];  // up to 7 bench player IDs
  customSlots: PitchCoordinate[]; // 11 coordinates (drag-and-drop customized)
}

export interface ClubColors {
  primary: string;
  secondary: string;
  accent: string;
  pattern: 'STRIPES' | 'HALVES' | 'SASH' | 'SOLID' | 'HOOPS';
}

export interface ClubStanding {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  form: ('G' | 'B' | 'M')[];
}

export interface ClubFinances {
  balance: number;         // Kulüp Kasası
  transferBudget: number;  // Transfer Bütçesi
  wageBudget: number;      // Yıllık Maaş Bütçesi
  seasonTicketIncome: number;
  seasonSponsorIncome: number;
  seasonTransferIncome: number;
  seasonTransferExpense: number;
  seasonWageExpense: number;
  seasonPrizeIncome: number;
}

export interface FinanceTransaction {
  id: string;
  week: number;
  season: number;
  category: 'MAC_GELIRI' | 'SPONSOR' | 'MAAS' | 'TRANSFER_GELIR' | 'TRANSFER_GIDER' | 'ODUL';
  description: string;
  amount: number; // positive = income, negative = expense
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  leagueId: string;
  countryCode: string;
  stadiumName: string;
  stadiumCapacity: number;
  reputation: number; // 1-100
  colors: ClubColors;
  finances: ClubFinances;
  tactics: ClubTactics;
  playerIds: string[];
  isReserveTier?: boolean; // For promoted/relegated pool
}

export interface League {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  flag: string;
  tier: number; // 1 = top 5, 2 = strong European, 3 = mid, 4 = developing
  reputation: number;
  clubIds: string[];        // Exactly 16 active clubs
  reserveClubIds: string[]; // 4 lower-division clubs for promotion/relegation
  prizePoolBase: number;
  uclSpots: number;
  uelSpots: number;
  ueclSpots: number;
  relegationSpots: number;
}

export interface MatchEvent {
  id: string;
  minute: number;
  type:
    | 'KICKOFF'
    | 'GOAL'
    | 'SAVE'
    | 'MISS'
    | 'WOODWORK'
    | 'TACKLE'
    | 'YELLOW_CARD'
    | 'RED_CARD'
    | 'INJURY'
    | 'SUBSTITUTION'
    | 'HALFTIME'
    | 'FULLTIME';
  teamSide: 'HOME' | 'AWAY' | 'NEUTRAL';
  playerId?: string;
  playerName?: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
  description: string;
  isKeyMoment: boolean;
  pitchX?: number; // 0-100 (0 = home goal, 100 = away goal)
  pitchY?: number; // 0-100
}

export interface MatchStats {
  homePossession: number;
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homeCorners: number;
  awayCorners: number;
  homeFouls: number;
  awayFouls: number;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;
  homeXG: number;
  awayXG: number;
}

export interface MatchPlayerRating {
  playerId: string;
  name: string;
  position: Position;
  clubId: string;
  rating: number;
  goals: number;
  assists: number;
  yellowCard: boolean;
  redCard: boolean;
  injured: boolean;
}

export interface MatchFixture {
  id: string;
  competitionType: 'LEAGUE' | EuropeanCupId;
  competitionId: string; // leagueId or cupId
  round: number; // 1..30 for league; 1..8 league phase, 9=R16, 10=QF, 11=SF, 12=FINAL
  roundLabel: string;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  penaltiesWinnerId?: string | null;
  stats?: MatchStats;
  events?: MatchEvent[];
  playerRatings?: MatchPlayerRating[];
  motmPlayerId?: string;
}

export type EuropeanStage = 'LEAGUE_PHASE' | 'ROUND_OF_16' | 'QUARTER_FINAL' | 'SEMI_FINAL' | 'FINAL' | 'COMPLETED';

export interface EuropeanCup {
  id: EuropeanCupId;
  name: string;
  shortName: string;
  stage: EuropeanStage;
  participantClubIds: string[]; // 36 clubs
  standings: Record<string, ClubStanding>;
  fixtures: MatchFixture[];
  championClubId: string | null;
}

export interface TransferOffer {
  id: string;
  playerId: string;
  fromClubId: string; // buying club
  toClubId: string;   // selling club
  type: 'BUY' | 'LOAN';
  fee: number;        // transfer fee or loan fee
  optionToBuyFee: number | null;
  proposedWage: number;
  contractYears: number;
  status: 'PENDING' | 'COUNTERED' | 'ACCEPTED' | 'REJECTED';
  counterFee?: number;
  maxWillingFee?: number;
  negotiationRound?: number;
  message: string;
  weekCreated: number;
}

export interface TransferRecord {
  id: string;
  season: number;
  week: number;
  playerId: string;
  playerName: string;
  playerOverall: number;
  fromClubId: string;
  fromClubName: string;
  toClubId: string;
  toClubName: string;
  fee: number;
  type: 'TRANSFER' | 'LOAN' | 'FREE';
}

export interface NewsItem {
  id: string;
  week: number;
  season: number;
  title: string;
  body: string;
  category: 'MAC' | 'TRANSFER' | 'AVRUPA' | 'KULUP' | 'ODUL';
  isRead: boolean;
}

export interface SeasonHistoryEntry {
  season: number;
  clubId: string;
  clubName: string;
  leagueName: string;
  leaguePosition: number;
  points: number;
  won: number;
  drawn: number;
  lost: number;
  europeanResult: string;
  trophies: string[];
}

export interface ManagerProfile {
  name: string;
  nationality: string;
  age: number;
  reputation: number; // 0-100
  matchesManaged: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  trophies: { season: number; title: string; clubName: string }[];
  history: SeasonHistoryEntry[];
}

export interface SeasonEndSummary {
  season: number;
  userLeaguePosition: number;
  userLeagueChampionId: string;
  topScorer: { playerId: string; name: string; clubName: string; goals: number } | null;
  bestPlayer: { playerId: string; name: string; clubName: string; rating: number } | null;
  promotedClubs: { leagueName: string; clubNames: string[] }[];
  relegatedClubs: { leagueName: string; clubNames: string[] }[];
  userPromotedOrRelegated: 'NONE' | 'RELEGATED';
  uclChampionId: string | null;
  uelChampionId: string | null;
  ueclChampionId: string | null;
  prizeMoneyEarned: number;
  youthGraduates: { name: string; position: Position; overall: number; potential: number }[];
  userGrowthHighlights: { name: string; delta: number; newOverall: number }[];
  qualifiedCup: EuropeanCupId | null;
}

export interface CareerState {
  saveId: string;
  createdAt: string;
  updatedAt: string;
  season: number;        // e.g. 2026
  currentWeek: number;   // 1..34 (30 league weeks + European knockout weeks)
  userClubId: string;
  manager: ManagerProfile;
  leagues: Record<string, League>;
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  leagueStandings: Record<string, Record<string, ClubStanding>>; // leagueId -> clubId -> standing
  leagueFixtures: Record<string, MatchFixture[]>; // leagueId -> fixtures
  europeanCups: Record<EuropeanCupId, EuropeanCup>;
  incomingOffers: TransferOffer[];
  outgoingOffers: TransferOffer[];
  transferHistory: TransferRecord[];
  financeLedger: FinanceTransaction[];
  news: NewsItem[];
  activeMatchId: string | null;
  seasonEnded: boolean;
  seasonEndSummary: SeasonEndSummary | null;
  wageModel?: 'ANNUAL';
}

export interface SaveSlotSummary {
  saveId: string;
  managerName: string;
  clubId: string;
  clubName: string;
  leagueName: string;
  season: number;
  currentWeek: number;
  updatedAt: string;
  reputation: number;
}

export type ScoutFocusType =
  | 'BALANCED'
  | 'POTENTIAL'
  | 'PACE_PHYSICAL'
  | 'ATTACK_FINISHING'
  | 'PLAYMAKER'
  | 'DEFENSE'
  | 'BARGAIN';

export interface ScoutDirective {
  commandText: string;
  position?: Position | 'ALL';
  focus?: ScoutFocusType;
  maxAge?: number;
  minAge?: number;
  minOverall?: number;
  maxBudget?: number | null; // null = no limit, -1 = club budget
  regionFilter?: 'ALL' | 'TR' | 'TOP5' | 'EMERGING';
  onlyListed?: boolean;
  onlyExpiring?: boolean;
}

export interface ScoutRecommendation {
  playerId: string;
  clubId: string;
  matchScore: number;
  estimatedFee: number;
  willingScore: number;
  willing: boolean;
  reasonSummary: string;
}
