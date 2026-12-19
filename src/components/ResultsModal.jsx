import {
  FlagCheckered,
  ArrowCounterClockwise,
  Garage,
  Trophy,
  Lightning,
  Target,
  Clock,
  Money,
  Sparkle
} from "@phosphor-icons/react";

function formatResultTimeNum(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(2)}`;
}

function WpmSparkline({ data = [] }) {
  if (!data || data.length < 2) return null;
  const w = 520;
  const h = 58;
  const padX = 4;
  const padY = 6;
  const max = Math.max(40, ...data);
  const min = Math.max(0, Math.min(...data) - 8);
  const range = Math.max(10, max - min);

  const points = data.map((val, i) => {
    const x = padX + (i / (data.length - 1)) * (w - padX * 2);
    const y = h - padY - ((val - min) / range) * (h - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(" L ")}`;
  const areaPath = `${linePath} L ${w - padX},${h - padY} L ${padX},${h - padY} Z`;
  const peak = Math.max(...data);

  return (
    <div className="sparkline-card">
      <div className="sparkline-head">
        <span>Speed Curve</span>
        <span className="sparkline-peak">Peak: {peak.toFixed(1)} WPM</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="sparkline-svg" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(45, 212, 191, 0.36)" />
            <stop offset="100%" stopColor="rgba(45, 212, 191, 0)" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#sparkFill)" />
        <path d={linePath} fill="none" stroke="#2dd4bf" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export default function ResultsModal({ results, onRaceAgain, onOpenGarage, onReturnToLobby, onOpenStories }) {
  if (!results) return null;
  const {
    place,
    totalRacers,
    timeSec,
    wpm,
    accuracy,
    earned,
    xpEarned = 0,
    leagueDelta = null,
    promoted = false,
    newDivision = "",
    maxStreak = 0,
    wpmHistory = [],
    missedKeys = [],
    newAchievements = [],
    isNewBest,
    leaderboard
  } = results;

  return (
    <div className="overlay">
      <section className="glass-card results-card" aria-label="Race Results">
        <div className="results-sheen" aria-hidden="true" />

        <div className="results-inner">
          {/* Header */}
          <header className={`results-banner ${place <= 3 ? "is-podium" : ""}`}>
            {place <= 3 && (
              <div className="results-podium-media" aria-hidden="true">
                <img
                  src="/images/results-podium.webp"
                  alt=""
                  width={960}
                  height={411}
                  loading="lazy"
                  decoding="async"
                />
                <div className="results-podium-scrim" />
              </div>
            )}
            <div className="results-banner-left">
              <div className="podium-badge">
                <FlagCheckered size={22} weight="duotone" />
              </div>
              <div className="results-heading">
                <h2>Race Results</h2>
                <p>
                  {place === 1
                    ? "Dominant win — checkered flag is yours!"
                    : place <= 3
                      ? "Strong podium finish! One more clean run for #1."
                      : "Solid effort — keep your streak steady and hit Backspace fast."}
                </p>
              </div>
            </div>

            <div className="results-banner-actions">
              {onOpenStories && (
                <button type="button" className="btn-res-garage" onClick={onOpenStories}>
                  <Sparkle size={15} weight="duotone" />
                  <span>Share</span>
                </button>
              )}
              {onReturnToLobby && (
                <button type="button" className="btn-res-garage" onClick={onReturnToLobby}>
                  <span>Lobby</span>
                </button>
              )}
              <button type="button" className="btn-res-garage" onClick={onOpenGarage}>
                <Garage size={16} weight="duotone" />
                <span>Garage</span>
              </button>
              <button type="button" className="btn-race-again" onClick={onRaceAgain}>
                <ArrowCounterClockwise size={16} weight="bold" />
                <span>RACE AGAIN</span>
              </button>
            </div>
          </header>

          {/* Unified 4-Stat Telemetry Strip */}
          <div className="res-telemetry-strip">
            <div className="res-tele-cell">
              <div className="res-tele-label">
                <Trophy size={15} weight="duotone" className="accent-amber" />
                <span>Placed</span>
              </div>
              <div className="res-tele-val">
                {place} <span className="res-tele-slash">/ {totalRacers}</span>
              </div>
            </div>

            <div className="res-tele-cell">
              <div className="res-tele-label">
                <Clock size={15} weight="duotone" className="accent-sky" />
                <span>Time</span>
              </div>
              <div className="res-tele-val">
                {formatResultTimeNum(timeSec)} <span className="res-tele-unit">min</span>
              </div>
            </div>

            <div className="res-tele-cell">
              <div className="res-tele-label">
                <Lightning size={15} weight="duotone" className="accent-teal" />
                <span>Speed</span>
              </div>
              <div className="res-tele-val">
                {wpm.toFixed(1)} <span className="res-tele-unit">WPM</span>
              </div>
            </div>

            <div className="res-tele-cell">
              <div className="res-tele-label">
                <Target size={15} weight="duotone" className="accent-violet" />
                <span>Accuracy</span>
              </div>
              <div className="res-tele-val">{accuracy.toFixed(1)}%</div>
            </div>
          </div>

          {/* Prize Money Earned Banner */}
          <div className="results-payout">
            <div className="payout-left">
              <div className="payout-icon">
                <Money size={18} weight="duotone" />
              </div>
              <span className="payout-label">Prize Money Earned</span>
            </div>

            <div className="payout-right">
              {isNewBest && (
                <span className="record-pill">
                  <Sparkle size={12} weight="duotone" />
                  <span>New Best WPM</span>
                </span>
              )}
              {xpEarned > 0 && <span className="xp-pill">+{xpEarned} XP</span>}
              {leagueDelta !== null && (
                <span className={`xp-pill ${leagueDelta < 0 ? "is-neg" : ""}`}>
                  {leagueDelta >= 0 ? `+${leagueDelta}` : leagueDelta} LP
                </span>
              )}
              {promoted && newDivision && (
                <span className="record-pill">PROMOTED: {newDivision}</span>
              )}
              {maxStreak >= 15 && <span className="streak-pill">{maxStreak}x Max</span>}
              <strong className="payout-amount">+${earned.toLocaleString()}</strong>
            </div>
          </div>

          <WpmSparkline data={wpmHistory} />

          {missedKeys.length > 0 && (
            <div className="missed-keys-row">
              <span className="missed-title">Missed Keys:</span>
              {missedKeys.map((m) => (
                <span key={m.key} className="missed-chip">
                  <kbd>{m.key}</kbd>
                  <small>×{m.count}</small>
                </span>
              ))}
            </div>
          )}

          {newAchievements.length > 0 && (
            <div className="ach-unlock-row">
              <span className="ach-unlock-title">Unlocked:</span>
              {newAchievements.map((a) => (
                <span key={a.id} className="ach-pill">
                  <Trophy size={13} weight="duotone" /> {a.label}
                </span>
              ))}
            </div>
          )}

          {/* Leaderboard Table */}
          <div className="standings-card">
            <table className="standings-table">
              <thead>
                <tr>
                  <th className="col-pos">Pos</th>
                  <th>Racer</th>
                  <th>Car</th>
                  <th>Progress</th>
                  <th className="align-right">Speed</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((r) => (
                  <tr key={`${r.name}-${r.lane}`} className={r.isPlayer ? "is-me" : ""}>
                    <td className="col-pos">
                      <span
                        className={`pos-chip ${
                          r.isPlayer ? "pos-me" : r.place === 1 ? "pos-1" : "pos-default"
                        }`}
                      >
                        #{r.place}
                      </span>
                    </td>
                    <td className={`racer-name ${r.isPlayer ? "is-me" : r.place === 1 ? "is-first" : ""}`}>
                      {r.isPlayer ? "You" : r.name}
                    </td>
                    <td className={`racer-car ${r.isPlayer ? "is-me" : ""}`}>{r.carName}</td>
                    <td className={`racer-prog ${r.isPlayer ? "is-me" : ""}`}>
                      {Math.round(Math.min(1, r.progress) * 100)}%
                    </td>
                    <td className={`align-right racer-speed ${r.isPlayer ? "is-me" : r.place === 1 ? "is-first" : ""}`}>
                      {r.wpm.toFixed(1)} <span className="speed-unit">WPM</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
