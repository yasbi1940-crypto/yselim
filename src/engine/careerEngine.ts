import {
  CareerState,
  Club,
  EuropeanCup,
  EuropeanCupId,
  League,
  MatchFixture,
  Player,
  Position,
  ScoutDirective,
  ScoutFocusType,
  ScoutRecommendation,
  SeasonEndSummary,
  TransferOffer,
} from '../types/game';
import {
  computeAnnualWage,
  computePlayerMarketValue,
  createEuropeanCupsForSeason,
  createGeneratedPlayer,
  createInitialStanding,
  generateLeagueSchedule,
  nextId,
} from './generator';
import {
  applyMatchOutcomeToState,
  simulateMatchFull,
  sortStandingsWithHeadToHead,
} from './matchEngine';
import { chooseSmartAITactics, getPositionGroup } from './tactics';

export function roundTransferFee(raw: number): number {
  if (raw < 1_000_000) {
    return Math.max(25_000, Math.round(raw / 25_000) * 25_000);
  }
  if (raw < 10_000_000) {
    return Math.round(raw / 100_000) * 100_000;
  }
  if (raw < 50_000_000) {
    return Math.round(raw / 250_000) * 250_000;
  }
  return Math.round(raw / 500_000) * 500_000;
}

export function canClubSellPlayer(
  club: Club,
  player: Player,
  players: Record<string, Player>
): { ok: boolean; reason?: string } {
  if (player.loanInfo) {
    return { ok: false, reason: 'Kiralık statüsündeki oyuncu şu anda satılamaz.' };
  }
  if (club.playerIds.length <= 15) {
    return { ok: false, reason: `${club.name} kadrosunda en az 15 oyuncu bulundurmak zorunda.` };
  }
  if (player.position === 'KL') {
    const gkCount = club.playerIds.filter((pid) => players[pid]?.position === 'KL').length;
    if (gkCount <= 1) {
      return { ok: false, reason: `${club.name} kadrodaki tek kaleciyi bırakmak istemiyor.` };
    }
  }
  return { ok: true };
}

export function recalculateAllPlayerMarketValues(career: CareerState): void {
  for (const club of Object.values(career.clubs)) {
    const leagueTier = career.leagues[club.leagueId]?.tier ?? 2;
    for (const pid of club.playerIds) {
      const p = career.players[pid];
      if (!p) continue;
      p.marketValue = computePlayerMarketValue(p, leagueTier);
    }
  }
}

export function seedAITransferListings(career: CareerState): void {
  for (const club of Object.values(career.clubs)) {
    if (club.id === career.userClubId) continue;
    const clubPlayers = club.playerIds.map((pid) => career.players[pid]).filter(Boolean);
    const alreadyListed = clubPlayers.filter((p) => p.isTransferListed || p.isLoanListed).length;
    if (alreadyListed >= 2) continue;

    const sortedByOvr = [...clubPlayers].sort((a, b) => a.overall - b.overall);
    let added = 0;
    for (const p of sortedByOvr) {
      if (alreadyListed + added >= 3) break;
      if (p.isTransferListed || p.isLoanListed || p.loanInfo) continue;
      if (p.position === 'KL' && sortedByOvr.filter((x) => x.position === 'KL').length <= 1) continue;

      if (p.age <= 21 && p.potential - p.overall >= 8 && Math.random() < 0.65) {
        p.isLoanListed = true;
        added += 1;
      } else if (p.overall <= club.reputation - 2 && Math.random() < 0.78) {
        p.isTransferListed = true;
        p.askingPrice = p.marketValue;
        added += 1;
      }
    }
  }
}

export function migrateCareerSaveState(career: CareerState): void {
  if (career.wageModel !== 'ANNUAL') {
    for (const club of Object.values(career.clubs)) {
      let totalAnnual = 0;
      for (const pid of club.playerIds) {
        const p = career.players[pid];
        if (!p) continue;
        p.annualWage = computeAnnualWage(p.overall, club.reputation);
        // Remove legacy weeklyWage property if present on saved JSON
        delete (p as unknown as Record<string, unknown>).weeklyWage;
        totalAnnual += p.annualWage;
      }
      club.finances.wageBudget = Math.round(totalAnnual * 1.22);
    }
    career.wageModel = 'ANNUAL';
  }
  for (const club of Object.values(career.clubs)) {
    if (club.id === career.userClubId || club.isReserveTier) continue;
    const clubPlayers = club.playerIds.map((id) => career.players[id]).filter(Boolean);
    club.tactics = chooseSmartAITactics(club.id, club.reputation, clubPlayers);
  }
  recalculateAllPlayerMarketValues(career);
  seedAITransferListings(career);
}

export const TOTAL_SEASON_WEEKS = 31; // Weeks 1-30 League (+ EU rounds), Week 31 European Finals

export function isTransferWindowOpen(week: number): { open: boolean; label: string } {
  if (week >= 1 && week <= 7) {
    return {
      open: true,
      label: `Transfer Dönemi Açık (${7 - week + 1} hafta kaldı · Son: 7. Hafta)`,
    };
  }
  return {
    open: false,
    label: 'Transfer Penceresi Kapalı (1–7. haftalar arası açık)',
  };
}

// Map career week -> European Cup round number
export function getEuropeanRoundForWeek(cupId: EuropeanCupId, week: number): number | null {
  const leagueWeeks =
    cupId === 'UECL' ? [3, 5, 7, 9, 11, 13] : [3, 5, 7, 9, 11, 13, 18, 20];
  const lpIdx = leagueWeeks.indexOf(week);
  if (lpIdx !== -1) return lpIdx + 1;
  if (week === 22) return 9;  // Son 16
  if (week === 25) return 10; // Çeyrek Final
  if (week === 28) return 11; // Yarı Final
  if (week === 31) return 12; // Final
  return null;
}

export function getUserFixtureForWeek(career: CareerState, week: number): {
  leagueFixture: MatchFixture | null;
  europeanFixture: MatchFixture | null;
} {
  const userClub = career.clubs[career.userClubId];
  const leagueFixtures = career.leagueFixtures[userClub.leagueId] || [];
  const leagueFixture =
    leagueFixtures.find(
      (f) => f.round === week && (f.homeClubId === career.userClubId || f.awayClubId === career.userClubId)
    ) || null;

  let europeanFixture: MatchFixture | null = null;
  for (const cupId of ['UCL', 'UEL', 'UECL'] as EuropeanCupId[]) {
    const cup = career.europeanCups[cupId];
    const r = getEuropeanRoundForWeek(cupId, week);
    if (!r) continue;
    const found = cup.fixtures.find(
      (f) => f.round === r && (f.homeClubId === career.userClubId || f.awayClubId === career.userClubId)
    );
    if (found) {
      europeanFixture = found;
      break;
    }
  }

  return { leagueFixture, europeanFixture };
}

export function evaluatePlayerWillingness(
  player: Player,
  targetClub: Club,
  targetLeague: League,
  offeredWage: number
): { score: number; willing: boolean; reason: string } {
  let score = 50;
  const repDiff = targetClub.reputation - player.overall;
  score += repDiff * 1.4;

  if (targetLeague.tier === 1) score += 12;
  else if (targetLeague.tier === 2) score += 5;

  const wageRatio = offeredWage / Math.max(25_000, player.annualWage);
  if (wageRatio >= 1.3) score += 22;
  else if (wageRatio >= 1.08) score += 12;
  else if (wageRatio >= 0.95) score += 2;
  else score -= 24;

  if (player.age >= 30 && wageRatio >= 1.08) score += 8;
  if (player.isTransferListed || player.isLoanListed) score += 18;

  const finalScore = Math.max(5, Math.min(98, Math.round(score)));
  const willing = finalScore >= 48;

  let reason = 'Kulübün projesi ve lig seviyesi oyuncuya cazip geliyor.';
  if (wageRatio < 0.95) {
    reason = 'Teklif edilen yıllık maaş mevcut yıllık maaşının altında kaldı.';
  } else if (repDiff < -10 && !player.isTransferListed) {
    reason = 'Oyuncu kariyerine daha yüksek itibarlı bir kulüpte devam etmek istiyor.';
  } else if (finalScore >= 75) {
    reason = 'Oyuncu kulübe katılmak için oldukça istekli.';
  }

  return { score: finalScore, willing, reason };
}

export function getSellerValuationDetails(
  player: Player,
  sellerClub: Club,
  buyerClub: Club
): { minAccept: number; multiplier: number; tags: string[] } {
  let mult = 1.0;
  const tags: string[] = [];

  if (player.isTransferListed) {
    mult -= 0.22;
    tags.push('Transfer listesinde (%22 indirim)');
  }
  if (player.contractYears <= 1) {
    mult -= 0.18;
    tags.push('Sözleşmesinin son yılı (%18 indirim)');
  } else if (player.contractYears === 2) {
    mult -= 0.05;
  } else if (player.contractYears >= 4) {
    mult += 0.1;
    tags.push('Uzun vadeli sözleşme (+%10)');
  }

  if (player.age <= 22 && player.potential - player.overall >= 5) {
    mult += 0.14;
    tags.push('Yüksek genç potansiyel (+%14)');
  }
  if (player.overall >= sellerClub.reputation + 2 && !player.isTransferListed) {
    mult += 0.15;
    tags.push('Kulübün kilit yıldızı (+%15)');
  }
  if (sellerClub.leagueId === buyerClub.leagueId && !player.isTransferListed) {
    mult += 0.08;
    tags.push('Aynı lig rakibi (+%8)');
  }

  const clampedMult = Math.max(0.72, Math.min(1.4, mult));
  const minAccept = roundTransferFee(player.marketValue * clampedMult);
  return { minAccept, multiplier: clampedMult, tags };
}

export function submitTransferOffer(
  career: CareerState,
  playerId: string,
  type: 'BUY' | 'LOAN',
  fee: number,
  proposedWage: number,
  contractYears: number,
  optionToBuyFee: number | null
): { updatedCareer: CareerState; result: 'ACCEPTED' | 'COUNTERED' | 'REJECTED'; message: string; counterFee?: number } {
  const player = career.players[playerId];
  const userClub = career.clubs[career.userClubId];
  const userLeague = career.leagues[userClub.leagueId];
  const sellerClub = Object.values(career.clubs).find((c) => c.playerIds.includes(playerId));

  if (!player || !sellerClub) {
    return { updatedCareer: career, result: 'REJECTED', message: 'Oyuncu bulunamadı.' };
  }
  if (sellerClub.id === userClub.id) {
    return { updatedCareer: career, result: 'REJECTED', message: 'Bu oyuncu zaten kadronuzda.' };
  }
  const win = isTransferWindowOpen(career.currentWeek);
  if (!win.open) {
    return { updatedCareer: career, result: 'REJECTED', message: 'Transfer dönemi şu anda kapalı.' };
  }
  if (fee > userClub.finances.transferBudget) {
    return { updatedCareer: career, result: 'REJECTED', message: 'Transfer bütçeniz bu teklif için yetersiz.' };
  }
  const sellCheck = canClubSellPlayer(sellerClub, player, career.players);
  if (!sellCheck.ok) {
    return {
      updatedCareer: career,
      result: 'REJECTED',
      message: sellCheck.reason || 'Kulüp oyuncuyu şu anda bırakmak istemiyor.',
    };
  }

  const willingness = evaluatePlayerWillingness(player, userClub, userLeague, proposedWage);
  if (!willingness.willing) {
    return {
      updatedCareer: career,
      result: 'REJECTED',
      message: `${player.firstName} ${player.lastName} teklifi reddetti: ${willingness.reason}`,
    };
  }

  const next = structuredClone(career);
  const { minAccept, tags } = getSellerValuationDetails(player, sellerClub, userClub);

  if (type === 'BUY') {
    if (fee >= minAccept) {
      executeTransferMove(next, playerId, sellerClub.id, userClub.id, fee, proposedWage, contractYears, 'TRANSFER', null);
      return {
        updatedCareer: next,
        result: 'ACCEPTED',
        message: `${sellerClub.name} ile €${Math.round(fee).toLocaleString('tr-TR')} bonservis karşılığında anlaşma sağlandı! ${player.firstName} ${player.lastName} kadroya katıldı.`,
      };
    } else if (fee >= minAccept * 0.68) {
      const counterFee = roundTransferFee(minAccept * 1.03);
      const reasonHint = tags.length > 0 ? ` (${tags[0]})` : '';
      return {
        updatedCareer: career,
        result: 'COUNTERED',
        counterFee,
        message: `${sellerClub.name} teklifi düşük buldu${reasonHint} ve €${counterFee.toLocaleString('tr-TR')} karşı teklif sundu.`,
      };
    } else {
      return {
        updatedCareer: career,
        result: 'REJECTED',
        message: `${sellerClub.name} teklifinizi beklentilerinin (€${minAccept.toLocaleString('tr-TR')}) çok altında olduğu için reddetti.`,
      };
    }
  } else {
    // LOAN
    const minLoanFee =
      player.isLoanListed || player.age <= 22
        ? Math.max(0, roundTransferFee(player.marketValue * 0.04))
        : roundTransferFee(player.marketValue * 0.09);

    if (optionToBuyFee !== null && optionToBuyFee < minAccept * 0.85) {
      const suggestedOption = roundTransferFee(minAccept * 1.02);
      return {
        updatedCareer: career,
        result: 'REJECTED',
        message: `${sellerClub.name} satın alma opsiyonu için en az €${suggestedOption.toLocaleString('tr-TR')} talep ediyor.`,
      };
    }

    if (fee >= minLoanFee || player.isLoanListed) {
      executeTransferMove(next, playerId, sellerClub.id, userClub.id, fee, proposedWage, 1, 'LOAN', optionToBuyFee);
      return {
        updatedCareer: next,
        result: 'ACCEPTED',
        message: `${player.firstName} ${player.lastName} sezon sonuna kadar kiralık olarak kadroya katıldı!`,
      };
    }
    return {
      updatedCareer: career,
      result: 'COUNTERED',
      counterFee: minLoanFee,
      message: `${sellerClub.name} kiralama için en az €${minLoanFee.toLocaleString('tr-TR')} kiralama bedeli istiyor.`,
    };
  }
}

export function executeTransferMove(
  career: CareerState,
  playerId: string,
  fromClubId: string,
  toClubId: string,
  fee: number,
  newWage: number,
  contractYears: number,
  type: 'TRANSFER' | 'LOAN',
  optionToBuyFee: number | null
): void {
  const player = career.players[playerId];
  const fromClub = career.clubs[fromClubId];
  const toClub = career.clubs[toClubId];
  if (!player || !fromClub || !toClub) return;

  fromClub.playerIds = fromClub.playerIds.filter((id) => id !== playerId);
  if (!toClub.playerIds.includes(playerId)) {
    toClub.playerIds.push(playerId);
  }

  // Assign free shirt number in new club
  const usedNums = new Set(toClub.playerIds.map((id) => career.players[id]?.shirtNumber).filter(Boolean));
  if (usedNums.has(player.shirtNumber)) {
    let n = 1;
    while (usedNums.has(n)) n++;
    player.shirtNumber = n;
  }

  player.annualWage = newWage;
  player.isTransferListed = false;
  player.isLoanListed = false;

  if (type === 'LOAN') {
    player.loanInfo = {
      fromClubId,
      toClubId,
      weeksRemaining: Math.max(1, TOTAL_SEASON_WEEKS - career.currentWeek + 1),
      optionToBuyFee,
      wageSharePct: 100,
    };
  } else {
    player.contractYears = contractYears;
    player.loanInfo = null;
  }

  // Financial update
  toClub.finances.transferBudget = Math.max(0, toClub.finances.transferBudget - fee);
  toClub.finances.balance -= fee;
  toClub.finances.seasonTransferExpense += fee;

  fromClub.finances.transferBudget += Math.round(fee * 0.75);
  fromClub.finances.balance += fee;
  fromClub.finances.seasonTransferIncome += fee;

  if (toClub.id === career.userClubId) {
    career.financeLedger.unshift({
      id: nextId('fin'),
      week: career.currentWeek,
      season: career.season,
      category: 'TRANSFER_GIDER',
      description: `${player.firstName} ${player.lastName} (${type === 'LOAN' ? 'Kiralık' : 'Bonservis'})`,
      amount: -fee,
    });
  } else if (fromClub.id === career.userClubId) {
    career.financeLedger.unshift({
      id: nextId('fin'),
      week: career.currentWeek,
      season: career.season,
      category: 'TRANSFER_GELIR',
      description: `${player.firstName} ${player.lastName} satışı (${toClub.name})`,
      amount: fee,
    });
  }

  // Refresh tactics for both clubs
  if (fromClub.id !== career.userClubId) {
    fromClub.tactics = chooseSmartAITactics(
      fromClub.id,
      fromClub.reputation,
      fromClub.playerIds.map((id) => career.players[id]).filter(Boolean)
    );
  }
  if (toClub.id !== career.userClubId) {
    toClub.tactics = chooseSmartAITactics(
      toClub.id,
      toClub.reputation,
      toClub.playerIds.map((id) => career.players[id]).filter(Boolean)
    );
  } else {
    // Add to user's bench if space
    if (toClub.tactics.benchIds.length < 7) {
      toClub.tactics.benchIds.push(playerId);
    }
  }

  career.transferHistory.unshift({
    id: nextId('tr'),
    season: career.season,
    week: career.currentWeek,
    playerId,
    playerName: `${player.firstName} ${player.lastName}`,
    playerOverall: player.overall,
    fromClubId,
    fromClubName: fromClub.name,
    toClubId,
    toClubName: toClub.name,
    fee,
    type,
  });
}

export function exerciseLoanBuyOption(
  career: CareerState,
  playerId: string
): { updatedCareer: CareerState; success: boolean; message: string } {
  const player = career.players[playerId];
  const userClub = career.clubs[career.userClubId];
  if (!player || !player.loanInfo || !player.loanInfo.optionToBuyFee) {
    return { updatedCareer: career, success: false, message: 'Satın alma opsiyonu bulunamadı.' };
  }
  const fee = player.loanInfo.optionToBuyFee;
  if (fee > userClub.finances.transferBudget) {
    return { updatedCareer: career, success: false, message: 'Satın alma opsiyonu için transfer bütçeniz yetersiz.' };
  }

  const next = structuredClone(career);
  const p = next.players[playerId];
  const uClub = next.clubs[next.userClubId];
  const seller = next.clubs[p.loanInfo!.fromClubId];

  uClub.finances.transferBudget -= fee;
  uClub.finances.balance -= fee;
  uClub.finances.seasonTransferExpense += fee;
  if (seller) {
    seller.finances.balance += fee;
    seller.finances.transferBudget += Math.round(fee * 0.75);
    seller.finances.seasonTransferIncome += fee;
  }

  p.loanInfo = null;
  p.contractYears = 3;

  next.financeLedger.unshift({
    id: nextId('fin'),
    week: next.currentWeek,
    season: next.season,
    category: 'TRANSFER_GIDER',
    description: `${p.firstName} ${p.lastName} satın alma opsiyonu kullanıldı`,
    amount: -fee,
  });

  next.transferHistory.unshift({
    id: nextId('tr'),
    season: next.season,
    week: next.currentWeek,
    playerId,
    playerName: `${p.firstName} ${p.lastName}`,
    playerOverall: p.overall,
    fromClubId: seller?.id || '',
    fromClubName: seller?.name || 'Eski Kulüp',
    toClubId: uClub.id,
    toClubName: uClub.name,
    fee,
    type: 'TRANSFER',
  });

  return {
    updatedCareer: next,
    success: true,
    message: `${p.firstName} ${p.lastName} opsiyonu kullanılarak kalıcı olarak transfer edildi!`,
  };
}

export function renewPlayerContract(
  career: CareerState,
  playerId: string,
  newWage: number,
  newYears: number
): { updatedCareer: CareerState; accepted: boolean; message: string } {
  const player = career.players[playerId];
  const userClub = career.clubs[career.userClubId];
  if (!player) return { updatedCareer: career, accepted: false, message: 'Oyuncu bulunamadı.' };

  const expectedMinWage = Math.round(
    computeAnnualWage(player.overall, userClub.reputation) * (player.age >= 32 ? 0.85 : 0.95)
  );
  if (newWage < Math.min(expectedMinWage, player.annualWage * 0.92)) {
    return {
      updatedCareer: career,
      accepted: false,
      message: `${player.lastName} en az €${expectedMinWage.toLocaleString('tr-TR')} yıllık maaş talep ediyor.`,
    };
  }

  const next = structuredClone(career);
  const np = next.players[playerId];
  const leagueTier = next.leagues[userClub.leagueId]?.tier ?? 2;
  np.annualWage = newWage;
  np.contractYears = newYears;
  np.morale = Math.min(100, np.morale + 6);
  np.marketValue = computePlayerMarketValue(np, leagueTier);

  return {
    updatedCareer: next,
    accepted: true,
    message: `${player.firstName} ${player.lastName} ile ${newYears} yıllık yeni sözleşme imzalandı!`,
  };
}

function buildIncomingOfferForPlayer(
  career: CareerState,
  buyer: Club,
  seller: Club,
  player: Player,
  offerType: 'BUY' | 'LOAN',
  askingPrice?: number
): TransferOffer {
  const baseVal = player.marketValue;
  const targetRef = askingPrice && askingPrice > 0 ? askingPrice : baseVal;

  if (offerType === 'LOAN') {
    const loanFee = Math.max(25_000, roundTransferFee(baseVal * (0.045 + Math.random() * 0.03)));
    const optionFee = roundTransferFee(baseVal * (0.96 + Math.random() * 0.12));
    return {
      id: nextId('off'),
      playerId: player.id,
      fromClubId: buyer.id,
      toClubId: seller.id,
      type: 'LOAN',
      fee: Math.min(Math.round(buyer.finances.transferBudget * 0.45), loanFee),
      optionToBuyFee: optionFee,
      proposedWage: Math.max(player.annualWage, Math.round(player.annualWage * 1.03)),
      contractYears: 1,
      status: 'PENDING',
      maxWillingFee: Math.min(Math.round(buyer.finances.transferBudget * 0.55), roundTransferFee(loanFee * 1.25)),
      negotiationRound: 0,
      message: `${buyer.name}, ${player.firstName} ${player.lastName} için kiralama + €${optionFee.toLocaleString('tr-TR')} satın alma opsiyonlu teklif sundu.`,
      weekCreated: career.currentWeek,
    };
  }

  // BUY offer: realistic market valuation, contract duration, listed status, and sensible budget cap
  const contractAdjust = player.contractYears <= 1 ? 0.78 : player.contractYears === 2 ? 0.92 : player.contractYears >= 4 ? 1.05 : 1.0;
  const anchorVal = player.isTransferListed
    ? Math.min(baseVal * 1.02, Math.max(baseVal * 0.78, targetRef))
    : baseVal;
  const desireMult = player.isTransferListed
    ? 0.84 + Math.random() * 0.14
    : 0.92 + Math.random() * 0.14;

  const rawBid = Math.min(
    buyer.finances.transferBudget * 0.62,
    anchorVal * contractAdjust * desireMult
  );
  const fee = roundTransferFee(Math.max(50_000, rawBid));
  const maxWilling = Math.min(
    Math.round(buyer.finances.transferBudget * 0.72),
    roundTransferFee(
      Math.max(
        fee * 1.08,
        baseVal * contractAdjust * (player.isTransferListed ? 1.08 : player.age <= 23 ? 1.2 : 1.12)
      )
    )
  );

  return {
    id: nextId('off'),
    playerId: player.id,
    fromClubId: buyer.id,
    toClubId: seller.id,
    type: 'BUY',
    fee,
    optionToBuyFee: null,
    proposedWage: Math.max(player.annualWage, Math.round(player.annualWage * 1.06)),
    contractYears: player.age >= 32 ? 2 : 4,
    status: 'PENDING',
    maxWillingFee: maxWilling,
    negotiationRound: 0,
    message: `${buyer.name}, ${player.firstName} ${player.lastName} için €${fee.toLocaleString('tr-TR')} bonservis teklif etti.`,
    weekCreated: career.currentWeek,
  };
}

function findInterestedBuyersForPlayer(
  career: CareerState,
  player: Player,
  sellerClub: Club,
  askingPrice: number
): { club: Club; score: number; offerType: 'BUY' | 'LOAN' }[] {
  const candidates: { club: Club; score: number; offerType: 'BUY' | 'LOAN' }[] = [];
  const priceRatio = askingPrice / Math.max(100_000, player.marketValue);

  for (const club of Object.values(career.clubs)) {
    if (club.isReserveTier || club.id === sellerClub.id) continue;
    if (club.playerIds.length >= 25) continue;

    // Skip if this buyer already has a pending offer on this player
    const alreadyBid = career.incomingOffers.some(
      (o) => o.playerId === player.id && o.fromClubId === club.id
    );
    if (alreadyBid) continue;

    const repDiff = player.overall - club.reputation;
    if (repDiff < -6 || repDiff > 7) continue;

    // Positional need check
    const posPlayers = club.playerIds
      .map((pid) => career.players[pid])
      .filter((cp) => cp && cp.position === player.position);
    const bestAtPos = posPlayers.reduce((m, cp) => Math.max(m, cp.overall), 0);
    const upgradesStarter = player.overall > bestAtPos;
    const thinAtPos = posPlayers.length <= 1;
    if (!upgradesStarter && !thinAtPos && Math.abs(repDiff) > 2) continue;

    const canBuyOutright =
      club.finances.transferBudget >= Math.max(askingPrice * 0.85, player.marketValue * 0.88) &&
      priceRatio <= 1.25;
    const canLoan =
      (player.isLoanListed || player.age <= 22) &&
      club.finances.transferBudget >= player.marketValue * 0.05;

    if (!canBuyOutright && !canLoan) continue;

    let score = 48;
    if (upgradesStarter) score += 26;
    if (thinAtPos) score += 20;
    if (Math.abs(repDiff) <= 3) score += 14;
    if (priceRatio <= 0.92) score += 22;
    else if (priceRatio <= 1.06) score += 10;
    else if (priceRatio >= 1.2) score -= 22;
    if (club.leagueId === sellerClub.leagueId) score -= 4;
    score += Math.random() * 14;

    const offerType: 'BUY' | 'LOAN' = canBuyOutright && !player.isLoanListed ? 'BUY' : canBuyOutright ? 'BUY' : 'LOAN';
    if (score >= 56) {
      candidates.push({ club, score, offerType });
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

export function offerPlayerToClubs(
  career: CareerState,
  playerId: string,
  askingPrice?: number
): { updatedCareer: CareerState; offersCreated: number; message: string } {
  const win = isTransferWindowOpen(career.currentWeek);
  if (!win.open) {
    return { updatedCareer: career, offersCreated: 0, message: 'Transfer dönemi kapalıyken kulüplere teklif sunulamaz.' };
  }

  const userClub = career.clubs[career.userClubId];
  const player = career.players[playerId];
  if (!player || !userClub.playerIds.includes(playerId)) {
    return { updatedCareer: career, offersCreated: 0, message: 'Oyuncu kadronuzda bulunamadı.' };
  }

  const sellCheck = canClubSellPlayer(userClub, player, career.players);
  if (!sellCheck.ok) {
    return { updatedCareer: career, offersCreated: 0, message: sellCheck.reason || 'Oyuncu şu an satılamaz.' };
  }

  if (player.lastOfferedWeek === career.currentWeek) {
    return {
      updatedCareer: career,
      offersCreated: 0,
      message: `${player.firstName} ${player.lastName} bu hafta zaten kulüplere önerildi. Yeni hafta veya gelen teklifleri bekleyin.`,
    };
  }

  const cleanAsking = roundTransferFee(askingPrice && askingPrice > 0 ? askingPrice : player.marketValue);
  const next = structuredClone(career);
  const np = next.players[playerId];
  np.isTransferListed = true;
  np.askingPrice = cleanAsking;
  np.lastOfferedWeek = career.currentWeek;

  const buyers = findInterestedBuyersForPlayer(next, np, next.clubs[next.userClubId], cleanAsking);
  if (buyers.length === 0) {
    const tooExpensive = cleanAsking > np.marketValue * 1.3;
    return {
      updatedCareer: next,
      offersCreated: 0,
      message: tooExpensive
        ? `${np.firstName} ${np.lastName} transfer listesine eklendi ancak €${cleanAsking.toLocaleString('tr-TR')} talebi piyasa değerinin üzerinde bulunduğu için şu an teklif gelmedi.`
        : `${np.firstName} ${np.lastName} transfer listesine eklendi. Şu an bütçesi uygun kulüp çıkmadı, hafta ilerledikçe teklifler gelebilir.`,
    };
  }

  const maxToAdd = Math.min(2, Math.max(1, Math.min(buyers.length, 4 - next.incomingOffers.length)));
  let created = 0;
  for (let i = 0; i < maxToAdd; i++) {
    const b = buyers[i];
    const offer = buildIncomingOfferForPlayer(next, b.club, next.clubs[next.userClubId], np, b.offerType, cleanAsking);
    next.incomingOffers.unshift(offer);
    created += 1;
  }

  return {
    updatedCareer: next,
    offersCreated: created,
    message: `${np.firstName} ${np.lastName} için ${created} kulüpten resmi teklif geldi! Gelen Teklifler sekmesinden yanıtlayabilirsiniz.`,
  };
}

export function respondToIncomingOffer(
  career: CareerState,
  offerId: string,
  action: 'ACCEPT' | 'REJECT' | 'COUNTER',
  counterFee?: number
): { updatedCareer: CareerState; message: string } {
  const next = structuredClone(career);
  const offerIdx = next.incomingOffers.findIndex((o) => o.id === offerId);
  if (offerIdx === -1) return { updatedCareer: career, message: 'Teklif bulunamadı.' };

  const offer = next.incomingOffers[offerIdx];
  const player = next.players[offer.playerId];
  const buyer = next.clubs[offer.fromClubId];
  const userClub = next.clubs[next.userClubId];

  if (!player || !buyer || !userClub.playerIds.includes(player.id)) {
    next.incomingOffers.splice(offerIdx, 1);
    return { updatedCareer: next, message: 'Teklif geçersiz olduğu için kaldırıldı.' };
  }

  if (action === 'REJECT') {
    next.incomingOffers.splice(offerIdx, 1);
    return { updatedCareer: next, message: `${buyer.name} kulübünün teklifi reddedildi.` };
  }

  const win = isTransferWindowOpen(next.currentWeek);
  if (!win.open) {
    next.incomingOffers.splice(offerIdx, 1);
    return { updatedCareer: next, message: 'Transfer dönemi kapandığı için teklif zaman aşımına uğradı.' };
  }

  const sellCheck = canClubSellPlayer(userClub, player, next.players);
  if (!sellCheck.ok) {
    return {
      updatedCareer: career,
      message: sellCheck.reason || 'Kadro kuralları nedeniyle bu oyuncu şu an satılamaz.',
    };
  }

  if (action === 'COUNTER' && counterFee) {
    const round = (offer.negotiationRound ?? 0) + 1;
    const maxWilling = Math.min(
      buyer.finances.transferBudget,
      offer.maxWillingFee ?? roundTransferFee(player.marketValue * (player.age <= 23 ? 1.28 : 1.18))
    );

    if (counterFee <= maxWilling) {
      executeTransferMove(
        next,
        player.id,
        next.userClubId,
        buyer.id,
        counterFee,
        offer.proposedWage,
        offer.contractYears,
        offer.type === 'LOAN' ? 'LOAN' : 'TRANSFER',
        offer.optionToBuyFee
      );
      next.incomingOffers.splice(offerIdx, 1);
      // Remove any other offers for this sold player
      if (offer.type === 'BUY') {
        next.incomingOffers = next.incomingOffers.filter((o) => o.playerId !== player.id);
      }
      return {
        updatedCareer: next,
        message: `${buyer.name} €${counterFee.toLocaleString('tr-TR')} karşı teklifinizi kabul etti ve transfer tamamlandı!`,
      };
    } else if (counterFee <= maxWilling * 1.18 && round < 3 && maxWilling > offer.fee) {
      const revisedFee = roundTransferFee((offer.fee + maxWilling) / 2);
      offer.fee = Math.max(offer.fee, revisedFee);
      offer.negotiationRound = round;
      offer.status = 'COUNTERED';
      offer.message = `${buyer.name} teklifini €${offer.fee.toLocaleString('tr-TR')} seviyesine yükseltti (Son turlardan biri).`;
      return {
        updatedCareer: next,
        message: `${buyer.name} €${counterFee.toLocaleString('tr-TR')} talebini fazla buldu ancak teklifini €${offer.fee.toLocaleString('tr-TR')} seviyesine çıkardı!`,
      };
    } else {
      next.incomingOffers.splice(offerIdx, 1);
      return {
        updatedCareer: next,
        message: `${buyer.name} €${counterFee.toLocaleString('tr-TR')} talebinizi bütçe sınırının üzerinde bularak masadan kalktı.`,
      };
    }
  }

  // ACCEPT
  if (offer.fee > buyer.finances.transferBudget) {
    next.incomingOffers.splice(offerIdx, 1);
    return { updatedCareer: next, message: `${buyer.name} kulübünün bütçesi yetersiz kaldığı için teklif iptal edildi.` };
  }

  executeTransferMove(
    next,
    player.id,
    next.userClubId,
    buyer.id,
    offer.fee,
    offer.proposedWage,
    offer.contractYears,
    offer.type === 'LOAN' ? 'LOAN' : 'TRANSFER',
    offer.optionToBuyFee
  );
  next.incomingOffers.splice(offerIdx, 1);
  if (offer.type === 'BUY') {
    next.incomingOffers = next.incomingOffers.filter((o) => o.playerId !== player.id);
  }
  return {
    updatedCareer: next,
    message: `${player.firstName} ${player.lastName}, ${buyer.name} kulübüne €${offer.fee.toLocaleString('tr-TR')} bedelle ${offer.type === 'LOAN' ? 'kiralandı' : 'satıldı'}!`,
  };
}

function advanceEuropeanCupStageIfReady(cup: EuropeanCup, clubs: Record<string, Club>): void {
  if (cup.stage === 'LEAGUE_PHASE') {
    const allLpPlayed = cup.fixtures.every((f) => f.played);
    if (!allLpPlayed) return;

    const sorted = sortStandingsWithHeadToHead(Object.values(cup.standings), cup.fixtures);
    const top16 = sorted.slice(0, 16).map((s) => s.clubId);
    cup.stage = 'ROUND_OF_16';
    for (let i = 0; i < 8; i++) {
      cup.fixtures.push({
        id: nextId('eu'),
        competitionType: cup.id,
        competitionId: cup.id,
        round: 9,
        roundLabel: 'Son 16 Turu',
        homeClubId: top16[i],
        awayClubId: top16[15 - i],
        played: false,
        homeGoals: null,
        awayGoals: null,
      });
    }
  } else if (cup.stage === 'ROUND_OF_16') {
    const r16 = cup.fixtures.filter((f) => f.round === 9);
    if (r16.some((f) => !f.played)) return;
    const winners = r16.map((f) => getWinnerId(f));
    cup.stage = 'QUARTER_FINAL';
    for (let i = 0; i < 4; i++) {
      cup.fixtures.push({
        id: nextId('eu'),
        competitionType: cup.id,
        competitionId: cup.id,
        round: 10,
        roundLabel: 'Çeyrek Final',
        homeClubId: winners[i * 2],
        awayClubId: winners[i * 2 + 1],
        played: false,
        homeGoals: null,
        awayGoals: null,
      });
    }
  } else if (cup.stage === 'QUARTER_FINAL') {
    const qf = cup.fixtures.filter((f) => f.round === 10);
    if (qf.some((f) => !f.played)) return;
    const winners = qf.map((f) => getWinnerId(f));
    cup.stage = 'SEMI_FINAL';
    for (let i = 0; i < 2; i++) {
      cup.fixtures.push({
        id: nextId('eu'),
        competitionType: cup.id,
        competitionId: cup.id,
        round: 11,
        roundLabel: 'Yarı Final',
        homeClubId: winners[i * 2],
        awayClubId: winners[i * 2 + 1],
        played: false,
        homeGoals: null,
        awayGoals: null,
      });
    }
  } else if (cup.stage === 'SEMI_FINAL') {
    const sf = cup.fixtures.filter((f) => f.round === 11);
    if (sf.some((f) => !f.played)) return;
    const winners = sf.map((f) => getWinnerId(f));
    cup.stage = 'FINAL';
    cup.fixtures.push({
      id: nextId('eu'),
      competitionType: cup.id,
      competitionId: cup.id,
      round: 12,
      roundLabel: 'Final',
      homeClubId: winners[0],
      awayClubId: winners[1],
      played: false,
      homeGoals: null,
      awayGoals: null,
    });
  } else if (cup.stage === 'FINAL') {
    const fin = cup.fixtures.find((f) => f.round === 12);
    if (!fin || !fin.played) return;
    cup.championClubId = getWinnerId(fin);
    cup.stage = 'COMPLETED';
    const champ = clubs[cup.championClubId];
    if (champ) {
      const reward = cup.id === 'UCL' ? 22_000_000 : cup.id === 'UEL' ? 12_000_000 : 7_000_000;
      champ.finances.balance += reward;
      champ.finances.seasonPrizeIncome += reward;
    }
  }
}

function getWinnerId(f: MatchFixture): string {
  if (f.penaltiesWinnerId) return f.penaltiesWinnerId;
  if ((f.homeGoals || 0) >= (f.awayGoals || 0)) return f.homeClubId;
  return f.awayClubId;
}

function runAITransfersForWeek(career: CareerState): void {
  const userClub = career.clubs[career.userClubId];
  const win = isTransferWindowOpen(career.currentWeek);

  // Clean stale or invalid incoming offers
  career.incomingOffers = career.incomingOffers.filter((o) => {
    const p = career.players[o.playerId];
    return Boolean(p && userClub.playerIds.includes(p.id) && !p.loanInfo && win.open);
  });

  if (!win.open) return;

  // 1. Measured weekly scouting of user's squad (max 3 total pending, max 2 new/week, 1 per player)
  const userPlayers = userClub.playerIds.map((pid) => career.players[pid]).filter(Boolean);
  let newOffersThisWeek = 0;

  // Check listed players first
  const listedUserPlayers = userPlayers.filter((p) => p.isTransferListed || p.isLoanListed);
  for (const up of listedUserPlayers) {
    if (career.incomingOffers.length >= 3 || newOffersThisWeek >= 2) break;
    if (!canClubSellPlayer(userClub, up, career.players).ok) continue;
    if (career.incomingOffers.some((o) => o.playerId === up.id)) continue;

    const asking = up.askingPrice && up.askingPrice > 0 ? up.askingPrice : up.marketValue;
    const ratio = asking / Math.max(100_000, up.marketValue);
    const bidChance = ratio <= 0.9 ? 0.55 : ratio <= 1.08 ? 0.42 : ratio <= 1.22 ? 0.25 : 0.08;

    if (Math.random() < bidChance) {
      const buyers = findInterestedBuyersForPlayer(career, up, userClub, asking);
      if (buyers.length > 0) {
        const chosen = buyers[Math.floor(Math.random() * Math.min(2, buyers.length))];
        const offer = buildIncomingOfferForPlayer(career, chosen.club, userClub, up, chosen.offerType, asking);
        career.incomingOffers.unshift(offer);
        newOffersThisWeek += 1;
      }
    }
  }

  // Occasional rare unsolicited bid on at most 1 standout unlisted player
  if (career.incomingOffers.length < 3 && newOffersThisWeek < 1 && Math.random() < 0.22) {
    const standoutUnlisted = userPlayers.filter(
      (up) =>
        !up.isTransferListed &&
        !up.isLoanListed &&
        !career.incomingOffers.some((o) => o.playerId === up.id) &&
        canClubSellPlayer(userClub, up, career.players).ok &&
        (up.overall >= 76 || (up.age <= 22 && up.potential >= 83))
    );
    if (standoutUnlisted.length > 0) {
      const pick = standoutUnlisted[Math.floor(Math.random() * standoutUnlisted.length)];
      const buyers = findInterestedBuyersForPlayer(career, pick, userClub, pick.marketValue);
      if (buyers.length > 0) {
        const chosen = buyers[0];
        const offer = buildIncomingOfferForPlayer(career, chosen.club, userClub, pick, chosen.offerType, pick.marketValue);
        career.incomingOffers.unshift(offer);
      }
    }
  }

  // 2. Active & smart AI-to-AI transfers across the 20 leagues (including user's league rivals!)
  const activeClubs = Object.values(career.clubs).filter((c) => !c.isReserveTier && c.id !== career.userClubId);
  const userLeagueRivals = activeClubs.filter((c) => c.leagueId === userClub.leagueId);
  const playerOwnerMap: Record<string, Club> = {};
  for (const c of Object.values(career.clubs)) {
    for (const pid of c.playerIds) {
      playerOwnerMap[pid] = c;
    }
  }

  let aiNewsAdded = 0;
  const attempts = 22;

  for (let i = 0; i < attempts; i++) {
    // Ensure some moves happen in user's league as well as across Europe
    const pool = i < 6 && userLeagueRivals.length > 0 ? userLeagueRivals : activeClubs;
    const buyer = pool[Math.floor(Math.random() * pool.length)];
    if (!buyer || buyer.finances.transferBudget < 300_000 || buyer.playerIds.length >= 26) continue;

    // Determine buyer's positional need
    const buyerSquad = buyer.playerIds.map((pid) => career.players[pid]).filter(Boolean);
    const groupCounts = { KL: 0, DEF: 0, ORT: 0, FOR: 0 };
    buyerSquad.forEach((p) => {
      groupCounts[getPositionGroup(p.position)] += 1;
    });
    const neededGroup: 'KL' | 'DEF' | 'ORT' | 'FOR' | null =
      groupCounts.KL < 2
        ? 'KL'
        : groupCounts.DEF < 6
          ? 'DEF'
          : groupCounts.ORT < 6
            ? 'ORT'
            : groupCounts.FOR < 4
              ? 'FOR'
              : null;

    const maxSpend = buyer.finances.transferBudget * 0.68;
    const wantLoan = buyer.finances.transferBudget < 1_500_000 || Math.random() < 0.22;

    const candidates = Object.values(career.players).filter((p) => {
      const seller = playerOwnerMap[p.id];
      if (!seller || seller.id === buyer.id || seller.id === userClub.id || seller.isReserveTier) return false;
      if (p.loanInfo || p.injury) return false;
      if (neededGroup && getPositionGroup(p.position) !== neededGroup) return false;
      if (!canClubSellPlayer(seller, p, career.players).ok || seller.playerIds.length <= 17) return false;

      if (wantLoan) {
        return (
          (p.isLoanListed || (p.age <= 22 && p.overall <= seller.reputation - 3)) &&
          p.overall >= buyer.reputation - 6 &&
          p.overall <= buyer.reputation + 4 &&
          p.marketValue * 0.06 <= maxSpend
        );
      }

      return (
        p.marketValue <= maxSpend &&
        p.overall >= buyer.reputation - 5 &&
        p.overall <= buyer.reputation + 5 &&
        (p.isTransferListed || p.contractYears <= 2 || Math.random() < 0.35)
      );
    });

    if (candidates.length === 0) continue;

    // Prefer transfer/loan listed targets or best fit
    candidates.sort((a, b) => {
      const aListed = a.isTransferListed || a.isLoanListed ? 1 : 0;
      const bListed = b.isTransferListed || b.isLoanListed ? 1 : 0;
      if (bListed !== aListed) return bListed - aListed;
      return b.overall - a.overall;
    });

    const target = candidates[Math.floor(Math.random() * Math.min(8, candidates.length))];
    const seller = playerOwnerMap[target.id];
    if (!seller) continue;

    const isLoan = wantLoan && (target.isLoanListed || target.age <= 22);
    const fee = isLoan
      ? Math.max(25_000, roundTransferFee(target.marketValue * 0.05))
      : roundTransferFee(
          target.marketValue * (target.isTransferListed ? 0.85 + Math.random() * 0.14 : 0.94 + Math.random() * 0.16)
        );
    if (fee > buyer.finances.transferBudget) continue;

    executeTransferMove(
      career,
      target.id,
      seller.id,
      buyer.id,
      fee,
      Math.max(50_000, Math.round(target.annualWage * (isLoan ? 1.0 : 1.06))),
      isLoan ? 1 : target.age >= 31 ? 2 : 4,
      isLoan ? 'LOAN' : 'TRANSFER',
      isLoan ? roundTransferFee(target.marketValue * 1.05) : null
    );
    playerOwnerMap[target.id] = buyer;

    if (
      aiNewsAdded < 2 &&
      !isLoan &&
      (fee >= 12_000_000 || buyer.leagueId === userClub.leagueId || seller.leagueId === userClub.leagueId)
    ) {
      aiNewsAdded += 1;
      career.news.unshift({
        id: nextId('news'),
        week: career.currentWeek,
        season: career.season,
        title: `Transfer Haberi: ${target.firstName} ${target.lastName} → ${buyer.shortName}`,
        body: `${buyer.name}, ${seller.name} kulübünden ${target.firstName} ${target.lastName}'ı €${fee.toLocaleString('tr-TR')} bonservisle kadrosuna kattı.`,
        category: 'TRANSFER',
        isRead: false,
      });
    }
  }

  seedAITransferListings(career);
}

export function completeWeekProgression(career: CareerState): CareerState {
  const next = structuredClone(career);
  const week = next.currentWeek;

  // 1. Simulate all unplayed league fixtures for this week across all 20 leagues
  for (const leagueId of Object.keys(next.leagueFixtures)) {
    const fixtures = next.leagueFixtures[leagueId];
    const standings = next.leagueStandings[leagueId];

    for (let i = 0; i < fixtures.length; i++) {
      const fx = fixtures[i];
      if (fx.round !== week || fx.played) continue;

      const homeClub = next.clubs[fx.homeClubId];
      const awayClub = next.clubs[fx.awayClubId];
      if (!homeClub || !awayClub) continue;

      if (homeClub.id !== next.userClubId) {
        homeClub.tactics = chooseSmartAITactics(
          homeClub.id,
          homeClub.reputation,
          homeClub.playerIds.map((id) => next.players[id]).filter(Boolean),
          awayClub.reputation,
          true
        );
      }
      if (awayClub.id !== next.userClubId) {
        awayClub.tactics = chooseSmartAITactics(
          awayClub.id,
          awayClub.reputation,
          awayClub.playerIds.map((id) => next.players[id]).filter(Boolean),
          homeClub.reputation,
          false
        );
      }

      const outcome = simulateMatchFull(fx, homeClub, awayClub, next.players, false);
      fixtures[i] = applyMatchOutcomeToState(fx, outcome, next.players, standings);
    }
  }

  // 2. Simulate all unplayed European Cup fixtures for this week
  for (const cupId of ['UCL', 'UEL', 'UECL'] as EuropeanCupId[]) {
    const cup = next.europeanCups[cupId];
    const r = getEuropeanRoundForWeek(cupId, week);
    if (r) {
      for (let i = 0; i < cup.fixtures.length; i++) {
        const fx = cup.fixtures[i];
        if (fx.round !== r || fx.played) continue;
        const homeClub = next.clubs[fx.homeClubId];
        const awayClub = next.clubs[fx.awayClubId];
        if (!homeClub || !awayClub) continue;

        if (homeClub.id !== next.userClubId) {
          homeClub.tactics = chooseSmartAITactics(
            homeClub.id,
            homeClub.reputation,
            homeClub.playerIds.map((id) => next.players[id]).filter(Boolean),
            awayClub.reputation,
            true
          );
        }
        if (awayClub.id !== next.userClubId) {
          awayClub.tactics = chooseSmartAITactics(
            awayClub.id,
            awayClub.reputation,
            awayClub.playerIds.map((id) => next.players[id]).filter(Boolean),
            homeClub.reputation,
            false
          );
        }

        const isKnockout = r >= 9;
        const outcome = simulateMatchFull(fx, homeClub, awayClub, next.players, isKnockout);
        cup.fixtures[i] = applyMatchOutcomeToState(
          fx,
          outcome,
          next.players,
          r <= 8 ? cup.standings : undefined
        );
      }
      advanceEuropeanCupStageIfReady(cup, next.clubs);
    }
  }

  // 3. Weekly recovery, injury healing, suspension decrement
  for (const player of Object.values(next.players)) {
    player.condition = Math.min(100, player.condition + 11);
    if (player.injury) {
      player.injury.weeksRemaining -= 1;
      if (player.injury.weeksRemaining <= 0) {
        player.injury = null;
      }
    }
    if (player.suspensionMatches > 0) {
      player.suspensionMatches -= 1;
    }
  }

  // 4. Finances: Matchday ticket revenue on home matches (salaries are paid annually at season start)
  const userClub = next.clubs[next.userClubId];

  const userWeekMatches = [
    ...(next.leagueFixtures[userClub.leagueId] || []).filter(
      (f) => f.round === week && f.homeClubId === userClub.id
    ),
    ...(['UCL', 'UEL', 'UECL'] as EuropeanCupId[]).flatMap((cid) => {
      const r = getEuropeanRoundForWeek(cid, week);
      return r
        ? next.europeanCups[cid].fixtures.filter((f) => f.round === r && f.homeClubId === userClub.id)
        : [];
    }),
  ];

  for (const hm of userWeekMatches) {
    const ticketRev = Math.round(
      userClub.stadiumCapacity * (hm.competitionType === 'LEAGUE' ? 28 : 42) * (0.78 + Math.random() * 0.2)
    );
    userClub.finances.balance += ticketRev;
    userClub.finances.seasonTicketIncome += ticketRev;
    next.financeLedger.unshift({
      id: nextId('fin'),
      week,
      season: next.season,
      category: 'MAC_GELIRI',
      description: `${next.clubs[hm.awayClubId]?.name || 'Rakip'} iç saha bilet geliri`,
      amount: ticketRev,
    });
  }
  next.financeLedger = next.financeLedger.slice(0, 60);

  // 5. Refresh AI club tactics for upcoming week's fixtures (smartly tailored to next opponent)
  const nextWeek = week + 1;
  const nextOppMap: Record<string, { oppRep: number; isHome: boolean }> = {};
  for (const leagueId of Object.keys(next.leagueFixtures)) {
    for (const fx of next.leagueFixtures[leagueId]) {
      if (fx.round !== nextWeek || fx.played) continue;
      const hClub = next.clubs[fx.homeClubId];
      const aClub = next.clubs[fx.awayClubId];
      if (hClub && aClub) {
        nextOppMap[hClub.id] = { oppRep: aClub.reputation, isHome: true };
        nextOppMap[aClub.id] = { oppRep: hClub.reputation, isHome: false };
      }
    }
  }
  for (const club of Object.values(next.clubs)) {
    if (club.id === next.userClubId || club.isReserveTier) continue;
    const matchCtx = nextOppMap[club.id];
    club.tactics = chooseSmartAITactics(
      club.id,
      club.reputation,
      club.playerIds.map((id) => next.players[id]).filter(Boolean),
      matchCtx?.oppRep,
      matchCtx?.isHome ?? true
    );
  }

  // 6. Refresh dynamic market values & run AI transfers / incoming offers
  recalculateAllPlayerMarketValues(next);
  runAITransfersForWeek(next);
  next.news = next.news.slice(0, 40);

  // 7. Advance week or trigger Season End
  if (week >= TOTAL_SEASON_WEEKS) {
    finalizeSeason(next);
  } else {
    next.currentWeek = week + 1;
  }

  return next;
}

export function applyUserMatchResult(
  career: CareerState,
  fixture: MatchFixture,
  outcome: ReturnType<typeof simulateMatchFull>
): CareerState {
  const next = structuredClone(career);
  const isLeague = fixture.competitionType === 'LEAGUE';
  const targetList = isLeague
    ? next.leagueFixtures[fixture.competitionId]
    : next.europeanCups[fixture.competitionId as EuropeanCupId].fixtures;
  const standingsMap = isLeague
    ? next.leagueStandings[fixture.competitionId]
    : fixture.round <= 8
      ? next.europeanCups[fixture.competitionId as EuropeanCupId].standings
      : undefined;

  const idx = targetList.findIndex((f) => f.id === fixture.id);
  if (idx !== -1) {
    targetList[idx] = applyMatchOutcomeToState(targetList[idx], outcome, next.players, standingsMap);
  }

  // Update Manager Career Stats & Reputation (NO board/sacking!)
  const isUserHome = fixture.homeClubId === next.userClubId;
  const userGoals = isUserHome ? outcome.homeGoals : outcome.awayGoals;
  const oppGoals = isUserHome ? outcome.awayGoals : outcome.homeGoals;
  const oppClub = next.clubs[isUserHome ? fixture.awayClubId : fixture.homeClubId];
  const userClub = next.clubs[next.userClubId];

  next.manager.matchesManaged += 1;
  next.manager.goalsFor += userGoals;
  next.manager.goalsAgainst += oppGoals;

  if (userGoals > oppGoals) {
    next.manager.wins += 1;
    const upsetBonus = oppClub && oppClub.reputation > userClub.reputation ? 2 : 1;
    next.manager.reputation = Math.min(99, next.manager.reputation + upsetBonus);
  } else if (userGoals === oppGoals) {
    next.manager.draws += 1;
  } else {
    next.manager.losses += 1;
    const lossDrop = oppClub && oppClub.reputation + 5 < userClub.reputation ? 2 : 1;
    next.manager.reputation = Math.max(15, next.manager.reputation - lossDrop);
  }

  // Add match news item
  next.news.unshift({
    id: nextId('news'),
    week: next.currentWeek,
    season: next.season,
    title: `${next.clubs[fixture.homeClubId].name} ${outcome.homeGoals}-${outcome.awayGoals} ${next.clubs[fixture.awayClubId].name}`,
    body: `${fixture.roundLabel} mücadelesi tamamlandı. Topla oynama: %${outcome.stats.homePossession} - %${outcome.stats.awayPossession}.`,
    category: fixture.competitionType === 'LEAGUE' ? 'MAC' : 'AVRUPA',
    isRead: false,
  });
  next.news = next.news.slice(0, 40);

  return next;
}

function finalizeSeason(career: CareerState): void {
  career.seasonEnded = true;

  const userClub = career.clubs[career.userClubId];
  const userLeague = career.leagues[userClub.leagueId];
  const sortedUserStandings = sortStandingsWithHeadToHead(
    Object.values(career.leagueStandings[userLeague.id]),
    career.leagueFixtures[userLeague.id]
  );

  const userPos = sortedUserStandings.findIndex((s) => s.clubId === userClub.id) + 1;
  const userStanding = sortedUserStandings[userPos - 1];
  const champId = sortedUserStandings[0]?.clubId || userClub.id;

  // League Prize Money for user
  const prizeMoney = Math.round(userLeague.prizePoolBase * Math.max(0.22, 1.15 - userPos * 0.055));
  userClub.finances.balance += prizeMoney;
  userClub.finances.transferBudget += Math.round(prizeMoney * 0.55);
  userClub.finances.seasonPrizeIncome += prizeMoney;
  career.financeLedger.unshift({
    id: nextId('fin'),
    week: TOTAL_SEASON_WEEKS,
    season: career.season,
    category: 'ODUL',
    description: `${userLeague.name} ${userPos}. sıra sezon sonu ödülü`,
    amount: prizeMoney,
  });

  // Manager Trophy & Reputation bonus
  const seasonTrophies: string[] = [];
  if (champId === userClub.id) {
    const tName = `${userLeague.country} ${userLeague.name} Şampiyonluğu`;
    seasonTrophies.push(tName);
    career.manager.trophies.push({ season: career.season, title: tName, clubName: userClub.name });
    career.manager.reputation = Math.min(99, career.manager.reputation + 8);
  }
  for (const cupId of ['UCL', 'UEL', 'UECL'] as EuropeanCupId[]) {
    if (career.europeanCups[cupId].championClubId === userClub.id) {
      const cName = career.europeanCups[cupId].name;
      seasonTrophies.push(cName);
      career.manager.trophies.push({ season: career.season, title: cName, clubName: userClub.name });
      career.manager.reputation = Math.min(99, career.manager.reputation + 10);
    }
  }

  // European Qualification check for user
  let qualifiedCup: EuropeanCupId | null = null;
  if (userPos <= userLeague.uclSpots) qualifiedCup = 'UCL';
  else if (userPos <= userLeague.uclSpots + userLeague.uelSpots) qualifiedCup = 'UEL';
  else if (userPos <= userLeague.uclSpots + userLeague.uelSpots + userLeague.ueclSpots) qualifiedCup = 'UECL';

  const userEurStatus =
    career.europeanCups.UCL.participantClubIds.includes(userClub.id)
      ? career.europeanCups.UCL.championClubId === userClub.id
        ? 'Şampiyonlar Ligi Şampiyonu'
        : 'Şampiyonlar Ligi Katılımcısı'
      : career.europeanCups.UEL.participantClubIds.includes(userClub.id)
        ? career.europeanCups.UEL.championClubId === userClub.id
          ? 'Avrupa Ligi Şampiyonu'
          : 'Avrupa Ligi Katılımcısı'
        : career.europeanCups.UECL.participantClubIds.includes(userClub.id)
          ? career.europeanCups.UECL.championClubId === userClub.id
            ? 'Konferans Ligi Şampiyonu'
            : 'Konferans Ligi Katılımcısı'
          : 'Katılmadı';

  career.manager.history.unshift({
    season: career.season,
    clubId: userClub.id,
    clubName: userClub.name,
    leagueName: `${userLeague.country} ${userLeague.name}`,
    leaguePosition: userPos,
    points: userStanding?.points || 0,
    won: userStanding?.won || 0,
    drawn: userStanding?.drawn || 0,
    lost: userStanding?.lost || 0,
    europeanResult: userEurStatus,
    trophies: seasonTrophies,
  });

  // Top scorer & best player in user's league
  const leaguePlayerList = userLeague.clubIds.flatMap((cid) =>
    career.clubs[cid].playerIds.map((pid) => ({ player: career.players[pid], clubName: career.clubs[cid].name }))
  ).filter((x) => x.player);

  const topScorerEntry = [...leaguePlayerList].sort((a, b) => b.player.seasonStats.goals - a.player.seasonStats.goals)[0];
  const bestPlayerEntry = [...leaguePlayerList]
    .filter((x) => x.player.seasonStats.ratedMatches >= 8)
    .sort(
      (a, b) =>
        b.player.seasonStats.totalRating / b.player.seasonStats.ratedMatches -
        a.player.seasonStats.totalRating / a.player.seasonStats.ratedMatches
    )[0];

  // Promotion & Relegation previews (executed on startNextSeason)
  const promotedClubs: { leagueName: string; clubNames: string[] }[] = [];
  const relegatedClubs: { leagueName: string; clubNames: string[] }[] = [];
  let userRel = false;

  for (const lg of Object.values(career.leagues)) {
    const sorted = sortStandingsWithHeadToHead(
      Object.values(career.leagueStandings[lg.id]),
      career.leagueFixtures[lg.id]
    );
    const relSlice = sorted.slice(-lg.relegationSpots).map((s) => s.clubId);
    if (relSlice.includes(userClub.id)) {
      userRel = true;
    }
    const relNames = relSlice
      .filter((cid) => cid !== userClub.id)
      .map((cid) => career.clubs[cid]?.name || '');
    const promNames = lg.reserveClubIds
      .slice(0, relNames.length)
      .map((cid) => career.clubs[cid]?.name || '');

    if (relNames.length > 0 && promNames.length > 0) {
      relegatedClubs.push({ leagueName: `${lg.country} ${lg.name}`, clubNames: relNames });
      promotedClubs.push({ leagueName: `${lg.country} ${lg.name}`, clubNames: promNames });
    }
  }

  const summary: SeasonEndSummary = {
    season: career.season,
    userLeaguePosition: userPos,
    userLeagueChampionId: champId,
    topScorer: topScorerEntry
      ? {
          playerId: topScorerEntry.player.id,
          name: `${topScorerEntry.player.firstName} ${topScorerEntry.player.lastName}`,
          clubName: topScorerEntry.clubName,
          goals: topScorerEntry.player.seasonStats.goals,
        }
      : null,
    bestPlayer: bestPlayerEntry
      ? {
          playerId: bestPlayerEntry.player.id,
          name: `${bestPlayerEntry.player.firstName} ${bestPlayerEntry.player.lastName}`,
          clubName: bestPlayerEntry.clubName,
          rating: Number(
            (bestPlayerEntry.player.seasonStats.totalRating / bestPlayerEntry.player.seasonStats.ratedMatches).toFixed(2)
          ),
        }
      : null,
    promotedClubs: promotedClubs.slice(0, 6),
    relegatedClubs: relegatedClubs.slice(0, 6),
    userPromotedOrRelegated: userRel ? 'RELEGATED' : 'NONE',
    uclChampionId: career.europeanCups.UCL.championClubId,
    uelChampionId: career.europeanCups.UEL.championClubId,
    ueclChampionId: career.europeanCups.UECL.championClubId,
    prizeMoneyEarned: prizeMoney,
    youthGraduates: [],
    userGrowthHighlights: [],
    qualifiedCup,
  };

  career.seasonEndSummary = summary;
}

export function startNextSeason(career: CareerState): CareerState {
  const next = structuredClone(career);
  const prevSeasonOrderByLeague: Record<string, string[]> = {};

  // 1. Capture league standings order & execute Promotion / Relegation across all 20 leagues
  for (const lg of Object.values(next.leagues)) {
    const sorted = sortStandingsWithHeadToHead(
      Object.values(next.leagueStandings[lg.id]),
      next.leagueFixtures[lg.id]
    );
    prevSeasonOrderByLeague[lg.id] = sorted.map((s) => s.clubId);

    // Relegate bottom AI clubs (user stays in top division to continue career seamlessly, with rep penalty if bottom 3)
    const relegatingIds = sorted
      .slice(-lg.relegationSpots)
      .map((s) => s.clubId)
      .filter((cid) => cid !== next.userClubId);

    if (sorted.slice(-lg.relegationSpots).some((s) => s.clubId === next.userClubId)) {
      next.manager.reputation = Math.max(15, next.manager.reputation - 5);
    }

    const promotingIds = lg.reserveClubIds.slice(0, relegatingIds.length);
    for (let i = 0; i < Math.min(relegatingIds.length, promotingIds.length); i++) {
      const relId = relegatingIds[i];
      const promId = promotingIds[i];
      next.clubs[relId].isReserveTier = true;
      next.clubs[promId].isReserveTier = false;

      lg.clubIds = lg.clubIds.map((id) => (id === relId ? promId : id));
      lg.reserveClubIds = lg.reserveClubIds.map((id) => (id === promId ? relId : id));
    }
  }

  // 2. Return expired loans
  for (const p of Object.values(next.players)) {
    if (p.loanInfo) {
      const { fromClubId, toClubId } = p.loanInfo;
      const fromClub = next.clubs[fromClubId];
      const toClub = next.clubs[toClubId];
      if (toClub) toClub.playerIds = toClub.playerIds.filter((id) => id !== p.id);
      if (fromClub && !fromClub.playerIds.includes(p.id)) fromClub.playerIds.push(p.id);
      p.loanInfo = null;
    }
  }

  // 3. Player aging, development/decline, contracts, and retirement
  next.season += 1;
  next.currentWeek = 1;
  next.seasonEnded = false;
  next.seasonEndSummary = null;

  const userGrowthHighlights: { name: string; delta: number; newOverall: number }[] = [];
  const userClub = next.clubs[next.userClubId];

  for (const club of Object.values(next.clubs)) {
    const survivingIds: string[] = [];
    for (const pid of club.playerIds) {
      const p = next.players[pid];
      if (!p) continue;

      p.lastSeasonOverall = p.overall;
      p.age += 1;
      p.contractYears = Math.max(1, p.contractYears - 1);

      // Retirement check for 36+
      if (p.age >= 37 || (p.age >= 35 && Math.random() < 0.45)) {
        delete next.players[pid];
        continue;
      }

      // Growth / Decline math
      const playedFactor = Math.min(1.4, 0.5 + p.seasonStats.appearances / 26);
      const avgRating = p.seasonStats.ratedMatches > 0 ? p.seasonStats.totalRating / p.seasonStats.ratedMatches : 6.6;
      const perfBonus = avgRating >= 7.1 ? 1 : avgRating >= 6.7 ? 0.5 : 0;

      let delta = 0;
      if (p.age <= 22 && p.overall < p.potential) {
        const gap = p.potential - p.overall;
        delta = Math.min(gap, Math.round((1.4 + Math.random() * 2.2) * playedFactor + perfBonus));
      } else if (p.age <= 26 && p.overall < p.potential) {
        delta = Math.random() < 0.65 ? Math.min(p.potential - p.overall, Math.round(1 * playedFactor + perfBonus)) : 0;
      } else if (p.age >= 31) {
        delta = p.age >= 34 ? -Math.round(1 + Math.random() * 2) : Math.random() < 0.55 ? -1 : 0;
      }

      if (delta !== 0) {
        p.overall = Math.max(50, Math.min(96, p.overall + delta));
        const attrKeys: (keyof typeof p.attributes)[] =
          p.position === 'KL'
            ? ['goalkeeping', 'physical', 'passing']
            : p.trainingFocus === 'ATTACK'
              ? ['shooting', 'dribbling', 'pace']
              : p.trainingFocus === 'DEFENSE'
                ? ['defending', 'physical', 'stamina']
                : p.trainingFocus === 'PHYSICAL'
                  ? ['pace', 'stamina', 'physical']
                  : ['passing', 'dribbling', 'shooting', 'defending'];
        for (const k of attrKeys) {
          p.attributes[k] = Math.max(30, Math.min(98, p.attributes[k] + delta));
        }
      }

      if (club.id === userClub.id && delta > 0) {
        userGrowthHighlights.push({
          name: `${p.firstName} ${p.lastName}`,
          delta,
          newOverall: p.overall,
        });
      }

      const clubLeagueTier = next.leagues[club.leagueId]?.tier ?? 2;
      p.marketValue = computePlayerMarketValue(p, clubLeagueTier);
      p.condition = 100;
      p.injury = null;
      p.suspensionMatches = 0;
      p.yellowCardAccumulation = 0;
      p.seasonStats = {
        appearances: 0,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        cleanSheets: 0,
        totalRating: 0,
        ratedMatches: 0,
        minutesPlayed: 0,
      };
      survivingIds.push(pid);
    }

    // Add 2 fresh Youth Academy Graduates every new season
    const positions: Position[] = ['KL', 'STP', 'SLB', 'SĞB', 'MDO', 'MO', 'MOO', 'SLK', 'SĞK', 'SNT'];
    const usedNums = new Set(survivingIds.map((id) => next.players[id]?.shirtNumber));
    const pickNum = () => {
      let n = 30;
      while (usedNums.has(n)) n++;
      usedNums.add(n);
      return n;
    };

    const youthCount = club.id === userClub.id ? 3 : 2;
    for (let y = 0; y < youthCount; y++) {
      const pos = positions[Math.floor(Math.random() * positions.length)];
      const yp = createGeneratedPlayer(club.countryCode, club.reputation, pos, next.season, pickNum(), true);
      next.players[yp.id] = yp;
      survivingIds.push(yp.id);
    }

    club.playerIds = survivingIds;
    club.tactics = chooseSmartAITactics(
      club.id,
      club.reputation,
      club.playerIds.map((id) => next.players[id]).filter(Boolean)
    );

    // Reset seasonal financial counters + inject new season sponsor + pay annual wages once
    const totalAnnualWages = club.playerIds.reduce((sum, pid) => sum + (next.players[pid]?.annualWage || 0), 0);
    const sponsor = Math.round(club.reputation * 115_000 + totalAnnualWages * 0.45);
    club.finances.seasonSponsorIncome = sponsor;
    club.finances.balance += sponsor - totalAnnualWages;
    club.finances.wageBudget = Math.round(totalAnnualWages * 1.22);
    club.finances.transferBudget = Math.max(
      club.finances.transferBudget,
      Math.round(club.reputation * (club.reputation >= 85 ? 420_000 : 140_000))
    );
    club.finances.seasonTicketIncome = 0;
    club.finances.seasonTransferIncome = 0;
    club.finances.seasonTransferExpense = 0;
    club.finances.seasonWageExpense = totalAnnualWages;
    club.finances.seasonPrizeIncome = 0;
  }

  // 4. Rebuild 30-week League Fixtures & Standings + European Cups
  for (const lg of Object.values(next.leagues)) {
    const st: Record<string, ReturnType<typeof createInitialStanding>> = {};
    lg.clubIds.forEach((cid) => {
      st[cid] = createInitialStanding(cid);
    });
    next.leagueStandings[lg.id] = st;
    next.leagueFixtures[lg.id] = generateLeagueSchedule(lg.id, lg.clubIds);
  }

  next.europeanCups = createEuropeanCupsForSeason(next.leagues, next.clubs, prevSeasonOrderByLeague);
  next.incomingOffers = [];
  next.outgoingOffers = [];
  seedAITransferListings(next);

  next.news.unshift({
    id: nextId('news'),
    week: 1,
    season: next.season,
    title: `${next.season}-${next.season + 1} Sezonu Başladı!`,
    body: `Altyapıdan 3 yeni genç yetenek A takıma yükseldi, yıllık maaşlar ödendi ve transfer dönemi 7. hafta sonuna kadar açıldı.`,
    category: 'KULUP',
    isRead: false,
  });

  next.financeLedger.unshift(
    {
      id: nextId('fin'),
      week: 1,
      season: next.season,
      category: 'MAAS',
      description: `${next.season} sezonu yıllık takım maaş ödemesi`,
      amount: -userClub.finances.seasonWageExpense,
    },
    {
      id: nextId('fin'),
      week: 1,
      season: next.season,
      category: 'SPONSOR',
      description: `${next.season} sezonu ana sponsorluk geliri`,
      amount: userClub.finances.seasonSponsorIncome,
    }
  );

  return next;
}

// --- YETENEK AVCISI (TALENT SCOUT) ---
export function parseScoutCommand(directive: ScoutDirective, userBudget: number): {
  positions: Position[] | null;
  focus: ScoutFocusType;
  maxAge: number | null;
  minAge: number | null;
  minOverall: number;
  maxBudget: number | null;
  regionFilter: 'ALL' | 'TR' | 'TOP5' | 'EMERGING';
  onlyListed: boolean;
  onlyExpiring: boolean;
  interpretedLabel: string;
} {
  const txt = directive.commandText
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');

  let positions: Position[] | null =
    directive.position && directive.position !== 'ALL' ? [directive.position] : null;
  if (!positions && txt.trim()) {
    if (txt.includes('kaleci') || txt.includes('kl')) positions = ['KL'];
    else if (txt.includes('sag bek') || txt.includes('sgb')) positions = ['SĞB'];
    else if (txt.includes('sol bek') || txt.includes('slb')) positions = ['SLB'];
    else if (txt.includes('bek')) positions = ['SLB', 'SĞB'];
    else if (txt.includes('stoper') || txt.includes('defans') || txt.includes('savunma')) positions = ['STP'];
    else if (txt.includes('on libero') || txt.includes('mdo') || txt.includes('defansif orta')) positions = ['MDO'];
    else if (txt.includes('10 numara') || txt.includes('moo') || txt.includes('ofansif orta')) positions = ['MOO'];
    else if (txt.includes('orta saha') || txt.includes('merkez')) positions = ['MO', 'MDO', 'MOO'];
    else if (txt.includes('sag kanat') || txt.includes('sgk')) positions = ['SĞK'];
    else if (txt.includes('sol kanat') || txt.includes('slk')) positions = ['SLK'];
    else if (txt.includes('kanat')) positions = ['SLK', 'SĞK'];
    else if (txt.includes('forvet') || txt.includes('santrafor') || txt.includes('golcu') || txt.includes('snt'))
      positions = ['SNT'];
  }

  let focus: ScoutFocusType = directive.focus || 'BALANCED';
  if (focus === 'BALANCED' && txt.trim()) {
    if (txt.includes('potansiyel') || txt.includes('yetenek') || txt.includes('wonderkid') || txt.includes('yildiz adayi')) {
      focus = 'POTENTIAL';
    } else if (txt.includes('hiz') || txt.includes('surat') || txt.includes('fizik') || txt.includes('dayanik')) {
      focus = 'PACE_PHYSICAL';
    } else if (txt.includes('sut') || txt.includes('bitirici') || txt.includes('golcu')) {
      focus = 'ATTACK_FINISHING';
    } else if (txt.includes('pas') || txt.includes('teknik') || txt.includes('dripling') || txt.includes('oyun kur')) {
      focus = 'PLAYMAKER';
    } else if (txt.includes('savunma') || txt.includes('mudahale') || txt.includes('sert')) {
      focus = 'DEFENSE';
    } else if (txt.includes('ucuz') || txt.includes('ekonomik') || txt.includes('firsat') || txt.includes('uygun')) {
      focus = 'BARGAIN';
    }
  }

  let maxAge: number | null = directive.maxAge ?? null;
  let minAge: number | null = directive.minAge ?? null;
  if (maxAge === null && txt.trim()) {
    const uMatch = txt.match(/(?:u|alt[iı]|<=?\s*)(\d{2})/) || txt.match(/(\d{2})\s*yas\s*alt/);
    if (uMatch) {
      maxAge = Number(uMatch[1]);
    } else if (txt.includes('genc') || txt.includes('altyapi')) {
      maxAge = 21;
    }
  }
  if (minAge === null && txt.trim()) {
    if (txt.includes('tecrube') || txt.includes('deneyim') || txt.includes('olgun')) {
      minAge = 27;
    }
  }

  let maxBudget: number | null =
    directive.maxBudget === -1 ? userBudget : (directive.maxBudget ?? null);
  if (maxBudget === null && txt.trim()) {
    const milMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*(?:m|milyon)/);
    const binMatch = txt.match(/(\d+)\s*(?:k|b|bin)/);
    if (milMatch) {
      maxBudget = Number(milMatch[1].replace(',', '.')) * 1_000_000;
    } else if (binMatch) {
      maxBudget = Number(binMatch[1]) * 1_000;
    } else if (txt.includes('butce') || txt.includes('ucuz') || txt.includes('ekonomik')) {
      maxBudget = Math.max(500_000, userBudget);
    }
  }

  let regionFilter = directive.regionFilter || 'ALL';
  if (regionFilter === 'ALL' && txt.trim()) {
    if (txt.includes('turkiye') || txt.includes('super lig') || txt.includes('yerli')) regionFilter = 'TR';
    else if (txt.includes('buyuk lig') || txt.includes('top 5') || txt.includes('premier') || txt.includes('la liga'))
      regionFilter = 'TOP5';
    else if (txt.includes('yukselen') || txt.includes('kuzey') || txt.includes('balkan')) regionFilter = 'EMERGING';
  }

  const onlyListed = Boolean(
    directive.onlyListed || txt.includes('satilik') || txt.includes('kiralik') || txt.includes('liste')
  );
  const onlyExpiring = Boolean(
    directive.onlyExpiring || txt.includes('sozlesme') || txt.includes('son yil') || txt.includes('bedava')
  );
  const minOverall = directive.minOverall ?? (focus === 'POTENTIAL' || focus === 'BARGAIN' ? 54 : 65);

  const parts: string[] = [];
  parts.push(`Mevki: ${positions ? positions.join('/') : 'Tümü'}`);
  if (maxAge) parts.push(`Maks. Yaş: ${maxAge}`);
  if (minAge) parts.push(`Min. Yaş: ${minAge}`);
  parts.push(`Min Güç: ${minOverall}`);
  if (maxBudget !== null) parts.push(`Maks. Bütçe: €${(maxBudget / 1_000_000).toFixed(1)}M`);
  if (onlyListed) parts.push('Transfer/Kiralık Listesi');
  if (onlyExpiring) parts.push('Sözleşmesi Bitenler');

  const focusLabels: Record<ScoutFocusType, string> = {
    BALANCED: 'Dengeli',
    POTENTIAL: 'Yüksek Potansiyel',
    PACE_PHYSICAL: 'Hız & Fizik',
    ATTACK_FINISHING: 'Hücum & Bitiricilik',
    PLAYMAKER: 'Pas & Teknik',
    DEFENSE: 'Savunma',
    BARGAIN: 'Fiyat/Performans',
  };
  parts.push(`Odak: ${focusLabels[focus]}`);

  return {
    positions,
    focus,
    maxAge,
    minAge,
    minOverall,
    maxBudget,
    regionFilter,
    onlyListed,
    onlyExpiring,
    interpretedLabel: parts.join(' · '),
  };
}

export function runTalentScout(
  career: CareerState,
  directive: ScoutDirective
): { interpretedLabel: string; recommendations: ScoutRecommendation[] } {
  const userClub = career.clubs[career.userClubId];
  const userLeague = career.leagues[userClub.leagueId];
  const parsed = parseScoutCommand(directive, userClub.finances.transferBudget);

  const playerClubMap: Record<string, Club> = {};
  for (const club of Object.values(career.clubs)) {
    for (const pid of club.playerIds) {
      playerClubMap[pid] = club;
    }
  }

  const scored: ScoutRecommendation[] = [];

  for (const p of Object.values(career.players)) {
    const sellerClub = playerClubMap[p.id];
    if (!sellerClub || sellerClub.id === userClub.id) continue;
    if (p.loanInfo) continue;

    const league = career.leagues[sellerClub.leagueId];
    if (parsed.regionFilter === 'TR' && sellerClub.countryCode !== 'TR') continue;
    if (parsed.regionFilter === 'TOP5' && (!league || league.tier !== 1)) continue;
    if (parsed.regionFilter === 'EMERGING' && (!league || league.tier < 3)) continue;

    if (parsed.positions && !parsed.positions.includes(p.position)) continue;
    if (parsed.maxAge !== null && p.age > parsed.maxAge) continue;
    if (parsed.minAge !== null && p.age < parsed.minAge) continue;
    if (p.overall < parsed.minOverall) continue;
    if (parsed.onlyListed && !p.isTransferListed && !p.isLoanListed) continue;
    if (parsed.onlyExpiring && p.contractYears > 1) continue;

    const { minAccept } = getSellerValuationDetails(p, sellerClub, userClub);
    if (parsed.maxBudget !== null && minAccept > parsed.maxBudget * 1.08) continue;

    const willingness = evaluatePlayerWillingness(p, userClub, userLeague, Math.round(p.annualWage * 1.1));
    if (!willingness.willing && parsed.focus !== 'POTENTIAL') continue;

    let score = p.overall * 0.65;
    if (parsed.focus === 'POTENTIAL') {
      const potGap = Math.max(0, p.potential - p.overall);
      score = p.potential * 0.72 + potGap * 2.1 + Math.max(0, 24 - p.age) * 1.4;
    } else if (parsed.focus === 'PACE_PHYSICAL') {
      score += (p.attributes.pace + p.attributes.physical + p.attributes.stamina) / 6;
    } else if (parsed.focus === 'ATTACK_FINISHING') {
      score += (p.attributes.shooting + p.attributes.dribbling) / 4;
    } else if (parsed.focus === 'PLAYMAKER') {
      score += (p.attributes.passing + p.attributes.dribbling) / 4;
    } else if (parsed.focus === 'DEFENSE') {
      score += (p.attributes.defending + p.attributes.physical) / 4;
    } else if (parsed.focus === 'BARGAIN') {
      const valRatio = p.overall / Math.max(0.25, minAccept / 1_000_000);
      score += Math.min(28, valRatio * 1.6);
      if (p.isTransferListed || p.contractYears <= 1) score += 10;
    }

    if (willingness.willing) score += 8;
    if (minAccept <= userClub.finances.transferBudget) score += 6;
    if (p.isTransferListed || p.isLoanListed) score += 5;

    const matchScore = Math.max(52, Math.min(99, Math.round(score)));
    const reasonParts: string[] = [];
    if (p.potential - p.overall >= 7) reasonParts.push(`${p.potential} potansiyel`);
    if (parsed.focus === 'PACE_PHYSICAL') reasonParts.push(`Hız ${p.attributes.pace} · Fizik ${p.attributes.physical}`);
    else if (parsed.focus === 'ATTACK_FINISHING') reasonParts.push(`Şut ${p.attributes.shooting} · Drib. ${p.attributes.dribbling}`);
    else if (parsed.focus === 'PLAYMAKER') reasonParts.push(`Pas ${p.attributes.passing} · Teknik ${p.attributes.dribbling}`);
    else if (parsed.focus === 'DEFENSE') reasonParts.push(`Savunma ${p.attributes.defending} · Fizik ${p.attributes.physical}`);
    else reasonParts.push(`${p.overall} GÇ · ${p.age} yaş`);

    if (p.isTransferListed) reasonParts.push('Transfer listesinde');
    else if (p.isLoanListed) reasonParts.push('Kiralık listesinde');
    if (p.contractYears <= 1) reasonParts.push('Sözleşmesi bitiyor');
    if (minAccept <= userClub.finances.transferBudget) reasonParts.push('Bütçeye uygun');

    scored.push({
      playerId: p.id,
      clubId: sellerClub.id,
      matchScore,
      estimatedFee: minAccept,
      willingScore: willingness.score,
      willing: willingness.willing,
      reasonSummary: reasonParts.join(' · '),
    });
  }

  scored.sort((a, b) => b.matchScore - a.matchScore);
  return {
    interpretedLabel: parsed.interpretedLabel,
    recommendations: scored.slice(0, 15),
  };
}
