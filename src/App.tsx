import { useEffect, useState } from 'react';
import { NavigationShell } from './components/NavigationShell';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LeagueSeed } from './data/leaguesAndClubs';
import {
  applyUserMatchResult,
  completeWeekProgression,
  exerciseLoanBuyOption,
  getUserFixtureForWeek,
  migrateCareerSaveState,
  offerPlayerToClubs,
  renewPlayerContract,
  respondToIncomingOffer,
  startNextSeason,
  submitTransferOffer,
} from './engine/careerEngine';
import { createNewCareerWorld } from './engine/generator';
import { pickBestTacticsForClub } from './engine/tactics';
import { SimulatedMatchOutcome } from './engine/matchEngine';
import { ClubHomeScreen } from './screens/ClubHomeScreen';
import { ClubSelectScreen } from './screens/ClubSelectScreen';
import { EuropeanCupsScreen } from './screens/EuropeanCupsScreen';
import { FinanceScreen } from './screens/FinanceScreen';
import { FixturesScreen } from './screens/FixturesScreen';
import { LeagueSelectScreen } from './screens/LeagueSelectScreen';
import { LeagueTableScreen } from './screens/LeagueTableScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { ManagerProfileScreen } from './screens/ManagerProfileScreen';
import { MarketTransfersScreen } from './screens/MarketTransfersScreen';
import { MatchSimScreen } from './screens/MatchSimScreen';
import { NewCareerScreen } from './screens/NewCareerScreen';
import { OpponentAnalysisScreen } from './screens/OpponentAnalysisScreen';
import { PlayerProfileModal } from './screens/PlayerProfileModal';
import { SeasonEndScreen } from './screens/SeasonEndScreen';
import { SquadScreen } from './screens/SquadScreen';
import { TacticsScreen } from './screens/TacticsScreen';
import { TransferCenterScreen } from './screens/TransferCenterScreen';
import {
  CareerState,
  ClubTactics,
  FormationId,
  MatchFixture,
  Player,
  PlayStyleId,
  SaveSlotSummary,
  ScreenId,
} from './types/game';
import { soundFX } from './utils/sound';
import { deleteCareer, listSaveSlots, loadCareer, saveCareer } from './utils/storage';

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('MAIN_MENU');
  const [saves, setSaves] = useState<SaveSlotSummary[]>(() => listSaveSlots());

  // New Career setup draft
  const [draftManager, setDraftManager] = useState<{ name: string; nationality: string; age: number }>({
    name: 'Emre Yılmaz',
    nationality: 'Türkiye',
    age: 38,
  });
  const [selectedLeagueSeed, setSelectedLeagueSeed] = useState<LeagueSeed | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Active Career State
  const [career, setCareer] = useState<CareerState | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchFixture | null>(null);
  const [inspectPlayerId, setInspectPlayerId] = useState<string | null>(null);
  const [analyzeClubId, setAnalyzeClubId] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(soundFX.muted);

  const isOnboardingScreen =
    screen === 'MAIN_MENU' ||
    screen === 'NEW_CAREER' ||
    screen === 'LEAGUE_SELECT' ||
    screen === 'CLUB_SELECT';

  const commitCareer = (next: CareerState) => {
    setCareer(next);
    saveCareer(next);
    setSaves(listSaveSlots());
  };

  useEffect(() => {
    if (career?.seasonEnded && screen !== 'SEASON_END' && !isOnboardingScreen) {
      setScreen('SEASON_END');
    }
  }, [career?.seasonEnded, screen, isOnboardingScreen]);

  const handleContinueSave = (saveId: string) => {
    const loaded = loadCareer(saveId);
    if (loaded) {
      migrateCareerSaveState(loaded);
      saveCareer(loaded);
      setSaves(listSaveSlots());
      setCareer(loaded);
      setScreen(loaded.seasonEnded ? 'SEASON_END' : 'CLUB_HOME');
    }
  };

  const handleDeleteSave = (saveId: string) => {
    deleteCareer(saveId);
    setSaves(listSaveSlots());
  };

  const handleStartNewCareer = () => {
    setSelectedLeagueSeed(null);
    setActiveMatch(null);
    setInspectPlayerId(null);
    setAnalyzeClubId(null);
    setScreen('NEW_CAREER');
  };

  const handleExitToMainMenu = () => {
    if (career) {
      saveCareer(career);
      setSaves(listSaveSlots());
    }
    setActiveMatch(null);
    setInspectPlayerId(null);
    setAnalyzeClubId(null);
    setCareer(null);
    setScreen('MAIN_MENU');
  };

  const handleManualSave = () => {
    if (!career) return;
    const updated = { ...career, updatedAt: new Date().toISOString() };
    setCareer(updated);
    saveCareer(updated);
    setSaves(listSaveSlots());
  };

  const handleSelectClubForNewCareer = (clubId: string) => {
    setIsCreating(true);
    window.setTimeout(() => {
      const world = createNewCareerWorld(
        draftManager.name,
        draftManager.nationality,
        draftManager.age,
        clubId
      );
      commitCareer(world);
      setIsCreating(false);
      setScreen('CLUB_HOME');
    }, 30);
  };

  const handleUpdateTactics = (tactics: ClubTactics) => {
    if (!career) return;
    const next = structuredClone(career);
    next.clubs[next.userClubId].tactics = tactics;
    commitCareer(next);
  };

  const handleUpdateMatchTactics = (
    formation: FormationId,
    playStyle: PlayStyleId,
    lineupIds: string[],
    benchIds: string[]
  ) => {
    if (!career) return;
    const next = structuredClone(career);
    const club = next.clubs[next.userClubId];
    club.tactics = {
      ...club.tactics,
      formation,
      playStyle,
      lineupIds,
      benchIds,
    };
    commitCareer(next);
  };

  const handleFinishMatch = (outcome: SimulatedMatchOutcome) => {
    if (!career || !activeMatch) return;
    let next = applyUserMatchResult(career, activeMatch, outcome);
    const remaining = getUserFixtureForWeek(next, next.currentWeek);
    const hasMoreUserMatches =
      (remaining.leagueFixture && !remaining.leagueFixture.played) ||
      (remaining.europeanFixture && !remaining.europeanFixture.played);

    if (!hasMoreUserMatches) {
      next = completeWeekProgression(next);
    }

    setActiveMatch(null);
    commitCareer(next);
    setScreen(next.seasonEnded ? 'SEASON_END' : 'CLUB_HOME');
  };

  const handleAdvanceWeek = () => {
    if (!career) return;
    const next = completeWeekProgression(career);
    commitCareer(next);
    if (next.seasonEnded) {
      setScreen('SEASON_END');
    }
  };

  const handleUpdatePlayer = (playerId: string, updater: (p: Player) => Player) => {
    if (!career || !career.players[playerId]) return;
    const next = structuredClone(career);
    next.players[playerId] = updater(next.players[playerId]);
    commitCareer(next);
  };

  const handleSubmitOffer = (
    playerId: string,
    type: 'BUY' | 'LOAN',
    fee: number,
    wage: number,
    years: number,
    optionToBuyFee: number | null
  ) => {
    if (!career) return { result: 'REJECTED' as const, message: 'Aktif kariyer yok.' };
    const res = submitTransferOffer(career, playerId, type, fee, wage, years, optionToBuyFee);
    if (res.result === 'ACCEPTED') {
      commitCareer(res.updatedCareer);
    }
    return { result: res.result, message: res.message, counterFee: res.counterFee };
  };

  const handleRenewContract = (playerId: string, newWage: number, newYears: number) => {
    if (!career) return { accepted: false, message: 'Aktif kariyer yok.' };
    const res = renewPlayerContract(career, playerId, newWage, newYears);
    if (res.accepted) {
      commitCareer(res.updatedCareer);
    }
    return { accepted: res.accepted, message: res.message };
  };

  const handleExerciseBuyOption = (playerId: string) => {
    if (!career) return { success: false, message: 'Aktif kariyer yok.' };
    const res = exerciseLoanBuyOption(career, playerId);
    if (res.success) {
      commitCareer(res.updatedCareer);
    }
    return { success: res.success, message: res.message };
  };

  const handleRespondIncoming = (
    offerId: string,
    action: 'ACCEPT' | 'REJECT' | 'COUNTER',
    counterFee?: number
  ) => {
    if (!career) return 'Aktif kariyer yok.';
    const res = respondToIncomingOffer(career, offerId, action, counterFee);
    commitCareer(res.updatedCareer);
    return res.message;
  };

  const handleOfferPlayerToClubs = (playerId: string, askingPrice?: number) => {
    if (!career) return { offersCreated: 0, message: 'Aktif kariyer yok.' };
    const res = offerPlayerToClubs(career, playerId, askingPrice);
    if (res.updatedCareer !== career) {
      commitCareer(res.updatedCareer);
    }
    return { offersCreated: res.offersCreated, message: res.message };
  };

  const handleAdjustBudget = (transferDelta: number) => {
    if (!career) return;
    const next = structuredClone(career);
    const fin = next.clubs[next.userClubId].finances;
    if (transferDelta > 0 && fin.balance >= transferDelta + 500_000) {
      fin.balance -= transferDelta;
      fin.transferBudget += transferDelta;
      commitCareer(next);
    } else if (transferDelta < 0 && fin.transferBudget >= Math.abs(transferDelta)) {
      fin.transferBudget += transferDelta;
      fin.balance -= transferDelta;
      commitCareer(next);
    }
  };

  const handleStartNextSeason = () => {
    if (!career) return;
    const next = startNextSeason(career);
    commitCareer(next);
    setScreen('CLUB_HOME');
  };

  const handleToggleMute = () => {
    soundFX.muted = !soundFX.muted;
    setMuted(soundFX.muted);
  };

  const handleApplyCounterTactic = (formation: FormationId, playStyle: PlayStyleId) => {
    if (!career) return;
    const next = structuredClone(career);
    const club = next.clubs[next.userClubId];
    const clubPlayers = club.playerIds.map((id) => next.players[id]).filter(Boolean);
    club.tactics = pickBestTacticsForClub(clubPlayers, formation, playStyle);
    commitCareer(next);
  };

  // Pre-career Onboarding Screens
  if (isOnboardingScreen || !career) {
    if (screen === 'NEW_CAREER') {
      return (
        <>
          <NewCareerScreen
            onBack={() => setScreen('MAIN_MENU')}
            onContinue={(name, nationality, age) => {
              setDraftManager({ name, nationality, age });
              setScreen('LEAGUE_SELECT');
            }}
          />
          <OfflineIndicator />
        </>
      );
    }
    if (screen === 'LEAGUE_SELECT') {
      return (
        <>
          <LeagueSelectScreen
            onBack={() => setScreen('NEW_CAREER')}
            onSelectLeague={(lg) => {
              setSelectedLeagueSeed(lg);
              setScreen('CLUB_SELECT');
            }}
          />
          <OfflineIndicator />
        </>
      );
    }
    if (screen === 'CLUB_SELECT' && selectedLeagueSeed) {
      return (
        <>
          <ClubSelectScreen
            league={selectedLeagueSeed}
            onBack={() => setScreen('LEAGUE_SELECT')}
            onSelectClub={handleSelectClubForNewCareer}
            isCreating={isCreating}
          />
          <OfflineIndicator />
        </>
      );
    }

    return (
      <>
        <MainMenuScreen
          saves={saves}
          onStartNewCareer={handleStartNewCareer}
          onContinueSave={handleContinueSave}
          onDeleteSave={handleDeleteSave}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Dedicated Full-Viewport Match Simulation Screen
  if (screen === 'MATCH_SIM' && activeMatch) {
    return (
      <MatchSimScreen
        career={career}
        fixture={activeMatch}
        onUpdateUserTactics={handleUpdateMatchTactics}
        onFinishMatch={handleFinishMatch}
      />
    );
  }

  // Dedicated Season End Screen
  if (screen === 'SEASON_END' && career.seasonEnded) {
    return <SeasonEndScreen career={career} onStartNextSeason={handleStartNextSeason} />;
  }

  return (
    <>
      <NavigationShell
        career={career}
        activeScreen={screen}
        onNavigate={(s) => {
          if (s !== 'OPPONENT_ANALYSIS') setAnalyzeClubId(null);
          setScreen(s);
        }}
        onExitToMainMenu={handleExitToMainMenu}
        onManualSave={handleManualSave}
        muted={muted}
        onToggleMute={handleToggleMute}
      >
        {screen === 'CLUB_HOME' && (
          <ClubHomeScreen
            career={career}
            onNavigate={(s) => setScreen(s)}
            onPlayMatch={(fx) => {
              setActiveMatch(fx);
              setScreen('MATCH_SIM');
            }}
            onAdvanceWeek={handleAdvanceWeek}
            onAnalyzeClub={(cid) => {
              setAnalyzeClubId(cid);
              setScreen('OPPONENT_ANALYSIS');
            }}
          />
        )}

        {screen === 'SQUAD' && (
          <SquadScreen career={career} onSelectPlayer={(pid) => setInspectPlayerId(pid)} />
        )}

        {screen === 'TACTICS' && (
          <TacticsScreen
            career={career}
            onUpdateTactics={handleUpdateTactics}
            onSelectPlayer={(pid) => setInspectPlayerId(pid)}
          />
        )}

        {screen === 'OPPONENT_ANALYSIS' && (
          <OpponentAnalysisScreen
            career={career}
            initialClubId={analyzeClubId}
            onSelectPlayer={(pid) => setInspectPlayerId(pid)}
            onApplyCounterTactic={handleApplyCounterTactic}
          />
        )}

        {screen === 'TRANSFERS' && (
          <TransferCenterScreen
            career={career}
            onSelectPlayer={(pid) => setInspectPlayerId(pid)}
            onRespondIncomingOffer={handleRespondIncoming}
            onOfferPlayerToClubs={handleOfferPlayerToClubs}
            onUpdatePlayer={handleUpdatePlayer}
          />
        )}

        {screen === 'MARKET_TRANSFERS' && (
          <MarketTransfersScreen
            career={career}
            onSelectPlayer={(pid) => setInspectPlayerId(pid)}
            onAnalyzeClub={(cid) => {
              setAnalyzeClubId(cid);
              setScreen('OPPONENT_ANALYSIS');
            }}
          />
        )}

        {screen === 'LEAGUE_TABLE' && (
          <LeagueTableScreen
            career={career}
            onSelectPlayer={(pid) => setInspectPlayerId(pid)}
            onAnalyzeClub={(cid) => {
              setAnalyzeClubId(cid);
              setScreen('OPPONENT_ANALYSIS');
            }}
          />
        )}

        {screen === 'FIXTURES' && <FixturesScreen career={career} />}

        {screen === 'EUROPEAN_CUPS' && <EuropeanCupsScreen career={career} />}

        {screen === 'FINANCE' && <FinanceScreen career={career} onAdjustBudget={handleAdjustBudget} />}

        {screen === 'MANAGER_PROFILE' && <ManagerProfileScreen career={career} />}
      </NavigationShell>

      {inspectPlayerId && (
        <PlayerProfileModal
          key={inspectPlayerId}
          career={career}
          playerId={inspectPlayerId}
          onClose={() => setInspectPlayerId(null)}
          onUpdatePlayer={handleUpdatePlayer}
          onOfferPlayerToClubs={handleOfferPlayerToClubs}
          onSubmitOffer={handleSubmitOffer}
          onRenewContract={handleRenewContract}
          onExerciseBuyOption={handleExerciseBuyOption}
        />
      )}
      <OfflineIndicator />
    </>
  );
}
