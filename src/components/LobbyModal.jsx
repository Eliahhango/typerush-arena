import {
  FlagCheckered,
  Trophy,
  Lightning,
  Money,
  Garage,
  Play,
  CloudRain,
  SunHorizon,
  Sparkle,
  Shuffle,
  BookOpen,
  CaretDown,
  Globe,
  Robot
} from "@phosphor-icons/react";
import { DIFFICULTIES, PASSAGES, THEMES } from "../game/data";
import { getDriverLevel } from "../hooks/useRaceEngine";
import CarPreview from "./CarPreview";

const THEME_ICONS = {
  rainy: CloudRain,
  sunset: SunHorizon,
  neon: Sparkle
};

export default function LobbyModal({
  isDemo = false,
  difficulty,
  onChangeDifficulty,
  theme,
  onChangeTheme,
  passageChoice,
  onChangePassage,
  customText = "",
  onChangeCustomText,
  raceMode = "solo",
  onChangeRaceMode,
  roomCodeInput = "",
  onChangeRoomCode,
  onlineStatus = "",
  onlineError = "",
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onChangePlayerName,
  save,
  activeCar,
  onStartRace,
  onOpenGarage
}) {
  const activeDiff = DIFFICULTIES.find((d) => d.id === difficulty) || DIFFICULTIES[1];
  const isRandomPassage = passageChoice === "random";
  const driver = getDriverLevel(save.xp || 0);

  return (
    <div className="overlay">
      <section className="glass-card lobby-card" aria-label="TypeRush Race Setup">
        <div className="lobby-sheen" aria-hidden="true" />

        <div className="lobby-inner">
          {/* Header: Brand + Active Car */}
          <header className="lobby-header">
            <div className="lobby-brand-group">
              <div className="brand-mark">
                <FlagCheckered size={24} weight="duotone" />
              </div>
              <div className="brand-copy">
                <div className="brand-title-row">
                  <h1>
                    Type<span>Rush</span>
                  </h1>
                  <span className="driver-lv-chip" title={`XP: ${save.xp || 0} / ${driver.nextCeil}`}>
                    LV.{driver.level}
                  </span>
                  {isDemo ? (
                    <span className="demo-badge">SOLO DEMO</span>
                  ) : (
                    save.isPro && (
                      <span className="pro-badge" title="Pro Membership: All cars, +25% rewards, Online Live">
                        PRO
                      </span>
                    )
                  )}
                </div>
                <p>Precision typing racer — hold your rhythm, hit every key, claim #1.</p>
              </div>
            </div>

            <button
              type="button"
              className="lobby-car-chip"
              onClick={onOpenGarage}
              title={`Active Vehicle: ${activeCar.name} (${activeCar.rating} PWR)`}
            >
              <CarPreview car={activeCar} width={64} height={26} />
              <span>
                {activeCar.name} <small className="chip-pwr">{activeCar.rating} PWR</small>
              </span>
            </button>
          </header>

          {/* Race Mode: Solo vs Online Live (hidden in Solo Demo mode) */}
          {!isDemo && (
            <div className="control-block">
              <label>Race Mode</label>
              <div className="segmented segmented-2" role="radiogroup" aria-label="Race Mode">
                <button
                  type="button"
                  role="radio"
                  aria-checked={raceMode === "solo"}
                  className={`seg-btn row ${raceMode === "solo" ? "active" : ""}`}
                  onClick={() => onChangeRaceMode?.("solo")}
                >
                  <Robot size={16} weight="duotone" />
                  <span>Solo vs AI</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={raceMode === "online"}
                  className={`seg-btn row ${raceMode === "online" ? "active" : ""}`}
                  onClick={() => onChangeRaceMode?.("online")}
                >
                  <Globe size={16} weight="duotone" />
                  <span>Online Live</span>
                </button>
              </div>

              {raceMode === "online" && (
                <div className="online-fields">
                  <label className="online-field-col">
                    <span>Driver Name</span>
                    <input
                      type="text"
                      className="online-input"
                      placeholder="Your driver name"
                      maxLength={18}
                      value={save.playerName || "ProDriver"}
                      onChange={(e) => onChangePlayerName?.(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                  </label>
                  <label className="online-field-col">
                    <span>Invitation Code</span>
                    <input
                      type="text"
                      className="online-input code"
                      placeholder="e.g. R7KQ"
                      maxLength={6}
                      value={roomCodeInput}
                      onChange={(e) => onChangeRoomCode?.(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                  </label>
                </div>
              )}

              {(onlineStatus === "error" || onlineError) && (
                <p className="online-err">
                  {onlineError || (
                    <>
                      Multiplayer server offline — run <code>npm run server</code> to connect!
                    </>
                  )}
                </p>
              )}
            </div>
          )}

          {/* Opponent Pace */}
          <div className="control-block">
            <div className="control-label-row">
              <label>{raceMode === "online" ? "AI Fill Bot Pace" : "Opponent Pace"}</label>
              <span className="pace-hint">{activeDiff.range}</span>
            </div>

            <div className="segmented" role="radiogroup" aria-label="Opponent Pace">
              {DIFFICULTIES.map((d) => {
                const isActive = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    className={`seg-btn ${isActive ? "active" : ""}`}
                    onClick={() => onChangeDifficulty(d.id)}
                  >
                    <span className="seg-title">{d.label}</span>
                    <small className="seg-sub">{d.range.replace(" WPM", "")}</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Track Weather */}
          <div className="control-block">
            <label>Track Weather</label>
            <div className="segmented segmented-3" role="radiogroup" aria-label="Track Weather">
              {Object.values(THEMES).map((t) => {
                const Icon = THEME_ICONS[t.id] || CloudRain;
                const isActive = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    className={`seg-btn row theme-card-btn ${isActive ? "active" : ""}`}
                    onClick={() => onChangeTheme(t.id)}
                  >
                    {t.previewImage && (
                      <img
                        src={t.previewImage}
                        alt=""
                        aria-hidden="true"
                        width={480}
                        height={206}
                        loading="lazy"
                        decoding="async"
                        className="theme-card-bg"
                      />
                    )}
                    <span className="theme-card-scrim" aria-hidden="true" />
                    <span className="theme-card-label">
                      <Icon size={16} weight="duotone" />
                      <span>{t.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Story Passage (Solo mode only — Online server syncs passage) */}
          {raceMode === "solo" && (
            <div className="control-block">
              <label htmlFor="passage-select">Story Passage</label>
              <div className="select-wrap">
                <span className="select-icon-left" aria-hidden="true">
                  {isRandomPassage ? <Shuffle size={16} weight="duotone" /> : <BookOpen size={16} weight="duotone" />}
                </span>
                <select
                  id="passage-select"
                  className="styled-select"
                  value={passageChoice}
                  onChange={(e) => onChangePassage(e.target.value)}
                >
                  <option value="random">Random Story</option>
                  <option value="0">Tom &amp; Mark Rafting — Featured</option>
                  <option value="custom">Custom Text…</option>
                  {PASSAGES.slice(1).map((p, idx) => {
                    const words = p.trim().split(/\s+/).length;
                    return (
                      <option key={idx + 1} value={String(idx + 1)}>
                        {p.slice(0, 38)}… — {words} words
                      </option>
                    );
                  })}
                </select>
                <span className="select-icon-right" aria-hidden="true">
                  <CaretDown size={16} weight="bold" />
                </span>
              </div>
              {passageChoice === "custom" && (
                <textarea
                  className="custom-passage-input"
                  rows={2}
                  placeholder="Paste or type your own sentence or paragraph (min 12 chars)…"
                  value={customText}
                  onChange={(e) => onChangeCustomText?.(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                />
              )}
            </div>
          )}

          {/* Unified Telemetry Strip */}
          <div className="telemetry-strip">
            <div className="tele-cell">
              <div className="tele-label">
                <Lightning size={14} weight="duotone" />
                <span>Best Speed</span>
              </div>
              <div className="tele-val">
                {save.bestWpm.toFixed(1)} <span className="tele-unit">WPM</span>
              </div>
            </div>

            <div className="tele-cell">
              <div className="tele-label">
                <Trophy size={14} weight="duotone" />
                <span>Races Won</span>
              </div>
              <div className="tele-val">{save.wins}</div>
            </div>

            <div className="tele-cell">
              <div className="tele-label is-teal">
                <Money size={15} weight="duotone" />
                <span>Bank</span>
              </div>
              <div className="tele-val is-teal">${save.cash.toLocaleString()}</div>
            </div>

            <div className="tele-cell">
              <div className="tele-label">
                <FlagCheckered size={14} weight="duotone" />
                <span>Total Races</span>
              </div>
              <div className="tele-val">{save.races}</div>
            </div>
          </div>

          {/* Recent Races Strip */}
          {save.history && save.history.length > 0 && (
            <div className="history-strip">
              <span className="history-title">Recent:</span>
              <div className="history-pills">
                {save.history.slice(0, 5).map((h, idx) => (
                  <span key={`${h.ts}-${idx}`} className={`history-pill ${h.place === 1 ? "is-win" : ""}`}>
                    <strong>#{h.place}</strong> {h.wpm.toFixed(1)} WPM · {Math.round(h.accuracy)}%
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Actions + Keyboard Hint */}
          <footer className="lobby-footer">
            <div className="lobby-actions">
              {raceMode === "online" ? (
                <>
                  <button type="button" className="btn-start" onClick={onCreateOnlineRoom || onStartRace}>
                    <Play size={17} weight="fill" />
                    <span>CREATE LOBBY</span>
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={roomCodeInput.trim().length < 4}
                    onClick={onJoinOnlineRoom || onStartRace}
                  >
                    <Globe size={17} weight="duotone" />
                    <span>JOIN CODE</span>
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn-start" onClick={onStartRace}>
                    <Play size={17} weight="fill" />
                    <span>START RACE</span>
                  </button>
                  <button type="button" className="btn-ghost" onClick={onOpenGarage}>
                    <Garage size={17} weight="duotone" />
                    <span>GARAGE</span>
                  </button>
                </>
              )}
            </div>

            <p className="lobby-hint">
              Press <kbd>Enter</kbd> to launch right onto the starting grid
            </p>
          </footer>
        </div>
      </section>
    </div>
  );
}
