import { useRaceEngine } from "./hooks/useRaceEngine";
import TopHud from "./components/TopHud";
import LobbyModal from "./components/LobbyModal";
import GarageModal from "./components/GarageModal";
import ResultsModal from "./components/ResultsModal";
import TypingConsole from "./components/TypingConsole";

export default function App() {
  const game = useRaceEngine();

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
        onToggleSound={game.handleToggleSound}
        onOpenGarage={() => game.setShowGarage(true)}
      />

      <main className="track-stage">
        <canvas ref={game.canvasRef} className="race-canvas" aria-label="Typing race track" />

        {game.phase === "lobby" && !game.showGarage && (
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
            onChangePlayerName={game.handleSetPlayerName}
            save={game.save}
            activeCar={game.activeCar}
            onStartRace={game.startNewRace}
            onOpenGarage={() => game.setShowGarage(true)}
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

        {game.phase === "finished" && game.results && !game.showGarage && (
          <ResultsModal
            results={game.results}
            onRaceAgain={game.startNewRace}
            onReturnToLobby={game.returnToLobby}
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
