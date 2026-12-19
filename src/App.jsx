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

function ArenaShell({ isDemoRoute, user, onUserUpdated, onNavigate, onLogout, onDemoRequestAuth }) {
  const [showStories, setShowStories] = useState(false);
  const [showLeagues, setShowLeagues] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const externalModalOpen = !isDemoRoute && (showStories || showLeagues || showProfile);

  const closeExternalModals = useCallback(() => {
    setShowStories(false);
    setShowLeagues(false);
    setShowProfile(false);
  }, []);

  const game = useRaceEngine({
    user: isDemoRoute ? null : user,
    isDemo: isDemoRoute,
    onUserUpdated,
    anyModalOpen: externalModalOpen,
    onCloseModals: closeExternalModals
  });

  useEffect(() => {
    if (isDemoRoute) {
      game.setRaceMode("solo");
      closeExternalModals();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemoRoute]);

  const openPanel = (panel) => {
    game.setShowGarage(panel === "garage");
    setShowStories(panel === "stories");
    setShowLeagues(panel === "leagues");
    setShowProfile(panel === "profile");
  };

  const anyModalOpen = externalModalOpen || game.showGarage;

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
        onGoHome={() => {
          game.returnToLobby();
          closeExternalModals();
          onNavigate("/");
        }}
        onDemoSignUp={() => onDemoRequestAuth("register")}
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
            onRequestAuth={() => onDemoRequestAuth("register")}
            onClose={() => setShowStories(false)}
          />
        )}

        {!isDemoRoute && showLeagues && (
          <LeaguesPanel
            user={user}
            onUserUpdated={onUserUpdated}
            onClose={() => setShowLeagues(false)}
          />
        )}

        {!isDemoRoute && showProfile && (
          <ProfilePanel
            user={user}
            onLogout={() => {
              game.returnToLobby();
              closeExternalModals();
              onLogout();
            }}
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

export default function App() {
  const [route, setRoute] = useState(() => normalizeRoute(window.location.pathname));
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [pendingAuthModal, setPendingAuthModal] = useState(null);

  const navigate = useCallback((to, { replace = false } = {}) => {
    const target = normalizeRoute(to);
    if (window.location.pathname !== target) {
      if (replace) window.history.replaceState({}, "", target);
      else window.history.pushState({}, "", target);
    }
    setRoute(target);
  }, []);

  useEffect(() => {
    const initial = normalizeRoute(window.location.pathname);
    if (window.location.pathname !== initial) {
      window.history.replaceState({}, "", initial);
      setRoute(initial);
    }

    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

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
        }
      })
      .catch(() => {
        setToken("");
      })
      .finally(() => {
        setTimeout(() => setBooting(false), 320);
      });
  }, []);

  const handleAuthenticated = (authedUser) => {
    setUser(authedUser);
    setPendingAuthModal(null);
    if (route === "/demo") {
      navigate("/", { replace: true });
    }
  };

  const handleLogout = async () => {
    try {
      if (getToken()) {
        await api.logout();
      }
    } catch {
      // ignore network failure on logout; still clear local session
    } finally {
      setToken("");
      setUser(null);
      navigate("/");
    }
  };

  const handleDemoRequestAuth = (mode = "register") => {
    setPendingAuthModal(mode);
    navigate("/");
  };

  if (booting) {
    return <LoadingOverlay stage="boot" />;
  }

  const isDemoRoute = route === "/demo";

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

  return (
    <ArenaShell
      key={isDemoRoute ? "demo" : `user-${user?.id || "anon"}`}
      isDemoRoute={isDemoRoute}
      user={user}
      onUserUpdated={setUser}
      onNavigate={navigate}
      onLogout={handleLogout}
      onDemoRequestAuth={handleDemoRequestAuth}
    />
  );
}
