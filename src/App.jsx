import { useCallback, useEffect, useState } from "react";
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

function normalizeRoute(path) {
  const clean = (path || "/").replace(/\/+$/, "") || "/";
  if (clean === "/" || clean === "/demo") return clean;
  return "/";
}

export default function App() {
  const [route, setRoute] = useState(() => normalizeRoute(window.location.pathname));
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [pendingAuthModal, setPendingAuthModal] = useState(null);

  const [showStories, setShowStories] = useState(false);
  const [showLeagues, setShowLeagues] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const game = useRaceEngine();

  const navigate = useCallback(
    (to, { replace = false } = {}) => {
      const target = normalizeRoute(to);
      if (window.location.pathname !== target) {
        if (replace) window.history.replaceState({}, "", target);
        else window.history.pushState({}, "", target);
      }
      setRoute(target);
      // Cleanly reset active modals & racing state when leaving /demo or switching route
      game.setShowGarage(false);
      setShowStories(false);
      setShowLeagues(false);
      setShowProfile(false);
      if (target === "/") {
        game.returnToLobby();
      } else if (target === "/demo") {
        game.setRaceMode("solo");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Handle unknown routes on initial load & browser Back/Forward (popstate)
  useEffect(() => {
    const initial = normalizeRoute(window.location.pathname);
    if (window.location.pathname !== initial) {
      window.history.replaceState({}, "", initial);
      setRoute(initial);
    }
    if (initial === "/demo") {
      game.setRaceMode("solo");
    }

    const onPopState = () => {
      const next = normalizeRoute(window.location.pathname);
      setRoute(next);
      game.setShowGarage(false);
      setShowStories(false);
      setShowLeagues(false);
      setShowProfile(false);
      if (next === "/") {
        game.returnToLobby();
      } else if (next === "/demo") {
        game.setRaceMode("solo");
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        setTimeout(() => setBooting(false), 320);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthenticated = (authedUser) => {
    setUser(authedUser);
    setPendingAuthModal(null);
    game.handleSetPlayerName(authedUser.username);
    if (route === "/demo") {
      navigate("/", { replace: true });
    }
  };

  const handleLogout = () => {
    setToken("");
    setUser(null);
    setShowProfile(false);
    setShowStories(false);
    setShowLeagues(false);
    game.returnToLobby();
    navigate("/");
  };

  const openPanel = (panel) => {
    game.setShowGarage(panel === "garage");
    setShowStories(panel === "stories");
    setShowLeagues(panel === "leagues");
    setShowProfile(panel === "profile");
  };

  const handleDemoRequestAuth = (mode = "register") => {
    setPendingAuthModal(mode);
    navigate("/");
  };

  if (booting) {
    return <LoadingOverlay stage="boot" />;
  }

  const isDemoRoute = route === "/demo";

  // Dedicated Homepage at `/` for unauthenticated visitors
  if (!isDemoRoute && !user) {
    return (
      <WelcomePage
        initialAuthMode={pendingAuthModal}
        onClearInitialAuth={() => setPendingAuthModal(null)}
        onAuthenticated={handleAuthenticated}
        onGuestPlay={() => navigate("/demo")}
      />
    );
  }

  const anyModalOpen =
    (!isDemoRoute && (showStories || showLeagues || showProfile)) || game.showGarage;

  return (
    <div className="app-shell">
      <TopHud
        isDemo={isDemoRoute}
        wpm={game.wpm}
        rank={game.rank}
        gapMeters={game.gapMeters}
        phase={game.phase}
        cash={game.save.cash}
        progress={game.progress}
        elapsedSec={game.elapsedSec}
        soundOn={game.soundOn}
        user={isDemoRoute ? null : user}
        onGoHome={() => navigate("/")}
        onDemoSignUp={() => handleDemoRequestAuth("register")}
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
            isDemo={isDemoRoute}
            difficulty={game.difficulty}
            onChangeDifficulty={game.setDifficulty}
            theme={game.theme}
            onChangeTheme={game.setTheme}
            passageChoice={game.passageChoice}
            onChangePassage={game.setPassageChoice}
            customText={game.customText}
            onChangeCustomText={game.setCustomText}
            raceMode={isDemoRoute ? "solo" : game.raceMode}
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
            onOpenGarage={() => openPanel("garage")}
          />
        )}

        {!isDemoRoute && game.phase === "mp_lobby" && game.lobbyRoom && !anyModalOpen && (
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

        {!isDemoRoute && showStories && (
          <StoriesPanel
            user={user}
            onRequestAuth={() => handleDemoRequestAuth("register")}
            onClose={() => setShowStories(false)}
          />
        )}

        {!isDemoRoute && showLeagues && (
          <LeaguesPanel
            user={user}
            onUserUpdated={setUser}
            onClose={() => setShowLeagues(false)}
          />
        )}

        {!isDemoRoute && showProfile && (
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
            onOpenStories={isDemoRoute ? undefined : () => openPanel("stories")}
            onOpenGarage={() => {
              game.setResults(null);
              openPanel("garage");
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
