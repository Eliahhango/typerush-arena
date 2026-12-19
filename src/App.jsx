import { useEffect, useState } from "react";
import { api, getToken, setToken } from "./services/api";
import { useRaceEngine } from "./hooks/useRaceEngine";
import WelcomePage from "./components/WelcomePage";
import LoadingOverlay from "./components/LoadingOverlay";
import TopHud from "./components/TopHud";
import LobbyModal from "./components/LobbyModal";
import MultiplayerLobby from "./components/MultiplayerLobby";
import GarageModal from "./components/GarageModal";
import StoriesPanel from "./components/StoriesPanel";
import LeaguesPanel from "./components/LeaguesPanel";
import ProfilePanel from "./components/ProfilePanel";
import ResultsModal from "./components/ResultsModal";
import TypingConsole from "./components/TypingConsole";

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [enteredAsGuest, setEnteredAsGuest] = useState(false);

  const [showStories, setShowStories] = useState(false);
  const [showLeagues, setShowLeagues] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const game = useRaceEngine();

  // Check existing session token on initial boot
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .me()
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
          game.handleSetPlayerName(res.user.username);
        }
      })
      .catch(() => {
        setToken("");
      })
      .finally(() => {
        setTimeout(() => setBooting(false), 380);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthenticated = (authedUser) => {
    setUser(authedUser);
    setEnteredAsGuest(false);
    game.handleSetPlayerName(authedUser.username);
  };

  const handleLogout = () => {
    setToken("");
    setUser(null);
    setShowProfile(false);
    setShowStories(false);
    setShowLeagues(false);
    setEnteredAsGuest(false);
    game.returnToLobby();
  };

  // Single exclusive panel switcher so modals never stack over each other
  const openPanel = (panel) => {
    game.setShowGarage(panel === "garage");
    setShowStories(panel === "stories");
    setShowLeagues(panel === "leagues");
    setShowProfile(panel === "profile");
  };

  if (booting) {
    return <LoadingOverlay stage="boot" />;
  }

  if (!user && !enteredAsGuest) {
    return (
      <WelcomePage
        onAuthenticated={handleAuthenticated}
        onGuestPlay={() => setEnteredAsGuest(true)}
      />
    );
  }

  const anyModalOpen = showStories || showLeagues || showProfile || game.showGarage;

  return (
    <div className="app-shell">
      <TopHud
        wpm={game.wpm}
        rank={game.rank}
        gapMeters={game.gapMeters}
        phase={game.phase}
        cash={game.save.cash}
        progress={game.progress}
        elapsedSec={game.elapsedSec}
        soundOn={game.soundOn}
        user={user}
        onToggleSound={game.handleToggleSound}
        onOpenGarage={() => openPanel("garage")}
        onOpenStories={() => openPanel("stories")}
        onOpenLeagues={() => openPanel("leagues")}
        onOpenProfile={() => openPanel("profile")}
      />

      <main className="track-stage">
        <canvas ref={game.canvasRef} className="race-canvas" aria-label="Typing race track" />

        {game.loadingStage && <LoadingOverlay stage={game.loadingStage} />}

        {game.phase === "lobby" && !anyModalOpen && !game.loadingStage && (
          <LobbyModal
            difficulty={game.difficulty}
            onChangeDifficulty={game.setDifficulty}
            theme={game.theme}
            onChangeTheme={game.setTheme}
            passageChoice={game.passageChoice}
            onChangePassage={game.setPassageChoice}
            customText={game.customText}
            onChangeCustomText={game.setCustomText}
            raceMode={game.raceMode}
            onChangeRaceMode={game.setRaceMode}
            roomCodeInput={game.roomCodeInput}
            onChangeRoomCode={game.setRoomCodeInput}
            onlineStatus={game.onlineStatus}
            onlineError={game.onlineError}
            onCreateOnlineRoom={game.createOnlineRoom}
            onJoinOnlineRoom={game.joinOnlineRoom}
            onChangePlayerName={game.handleSetPlayerName}
            save={game.save}
            activeCar={game.activeCar}
            onStartRace={game.startNewRace}
            onOpenGarage={() => game.setShowGarage(true)}
          />
        )}

        {game.phase === "mp_lobby" && game.lobbyRoom && !anyModalOpen && (
          <MultiplayerLobby
            room={game.lobbyRoom}
            myClientId={game.myClientId}
            notice={game.lobbyNotice}
            onStartRace={game.startLobbyRace}
            onKickPlayer={game.kickLobbyPlayer}
            onToggleBots={game.toggleLobbyBots}
            onLeaveLobby={game.returnToLobby}
          />
        )}

        {game.showGarage && (
          <GarageModal
            save={game.save}
            onBuy={game.handleBuyCar}
            onEquip={game.handleEquipCar}
            onClose={game.handleCloseGarage}
          />
        )}

        {showStories && (
          <StoriesPanel
            user={user}
            onRequestAuth={() => {
              setShowStories(false);
              setEnteredAsGuest(false);
            }}
            onClose={() => setShowStories(false)}
          />
        )}

        {showLeagues && (
          <LeaguesPanel
            user={user}
            onUserUpdated={setUser}
            onClose={() => setShowLeagues(false)}
          />
        )}

        {showProfile && (
          <ProfilePanel
            user={user}
            onLogout={handleLogout}
            onClose={() => setShowProfile(false)}
          />
        )}

        {game.phase === "finished" && game.results && !anyModalOpen && !game.loadingStage && (
          <ResultsModal
            results={game.results}
            onRaceAgain={game.startNewRace}
            onReturnToLobby={game.returnToLobby}
            onOpenStories={() => setShowStories(true)}
            onOpenGarage={() => {
              game.setResults(null);
              game.setShowGarage(true);
            }}
          />
        )}
      </main>

      <input
        ref={game.hiddenInputRef}
        type="text"
        className="hidden-input"
        aria-label="Typing input"
        tabIndex={-1}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />

      <TypingConsole
        phase={game.phase}
        passage={game.passage}
        typedIndex={game.typedIndex}
        hasError={game.hasError}
        wpm={game.wpm}
        bestWpm={game.save.bestWpm}
        countdownState={game.countdownState}
        streak={game.streak}
        mistakes={game.mistakes}
        nitroCharge={game.nitroCharge}
        nitroActive={game.nitroActive}
        onTriggerNitro={game.triggerNitro}
        onFocusTicker={() => game.hiddenInputRef.current?.focus()}
      />
    </div>
  );
}
