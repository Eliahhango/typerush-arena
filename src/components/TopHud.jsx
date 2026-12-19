import { Volume2, VolumeX, Warehouse, Gauge, Timer, Banknote, Car, Trophy, Sparkles, User } from "lucide-react";

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
}

export default function TopHud({
  wpm,
  rank = 5,
  gapMeters = 0,
  phase = "lobby",
  cash,
  progress,
  elapsedSec,
  soundOn,
  user,
  onToggleSound,
  onOpenGarage,
  onOpenStories,
  onOpenLeagues,
  onOpenProfile
}) {
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  const showRank = phase === "racing" || phase === "finished";
  const gapLabel = gapMeters > 0 ? `+${gapMeters}m` : `${gapMeters}m`;

  return (
    <header className="hud-top">
      <div className="hud-group">
        <div className="hud-pill hud-wpm" title="Live speed">
          <Gauge size={16} className="hud-ico accent-teal" />
          <span className="hud-num">{Math.round(wpm)}</span>
          <span className="hud-unit">WPM</span>
        </div>

        {showRank && (
          <div
            className={`hud-pill hud-rank ${rank === 1 ? "is-first" : ""}`}
            title={rank === 1 ? "Lead ahead of #2" : "Gap to #1 leader"}
          >
            <Trophy size={14} />
            <span className="hud-rank-val">#{rank}</span>
            {phase === "racing" && <span className="hud-gap">{gapLabel}</span>}
          </div>
        )}

        <div className="hud-pill hud-cash" title="Bank balance">
          <Banknote size={15} className="accent-teal" />
          <span className="hud-num-sm">${cash.toLocaleString()}</span>
        </div>
      </div>

      <div className="hud-center" title={`Race progress: ${pct}%`}>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
          <div className="progress-car-marker" style={{ left: `calc(${pct}% - 10px)` }}>
            <Car size={12} />
          </div>
        </div>
        <span className="progress-pct">{pct}%</span>
      </div>

      <div className="hud-group">
        <button type="button" className="hud-btn-garage" onClick={onOpenStories} title="Stories">
          <Sparkles size={14} className="accent-teal" />
          <span className="hide-sm">Stories</span>
        </button>
        <button type="button" className="hud-btn-garage" onClick={onOpenLeagues} title="Leagues & Tournaments">
          <Trophy size={14} className="accent-amber" />
          <span className="hide-sm">Leagues</span>
        </button>
        <button type="button" className="hud-btn-garage" onClick={onOpenGarage} title="Showroom Garage">
          <Warehouse size={14} />
          <span className="hide-sm">Garage</span>
        </button>
        {user && (
          <button type="button" className="hud-btn-garage" onClick={onOpenProfile} title="Driver Profile">
            <User size={14} className="accent-sky" />
            <span className="hide-sm">{user.username}</span>
          </button>
        )}
        <button
          type="button"
          className="hud-btn-icon"
          onClick={onToggleSound}
          title={soundOn ? "Mute sound" : "Unmute sound"}
          aria-label="Toggle Sound"
        >
          {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
        <div className="hud-pill hud-timer" title="Elapsed race time">
          <Timer size={15} className="hud-ico accent-sky" />
          <span className="hud-mono">{formatTimer(elapsedSec)}</span>
        </div>
      </div>
    </header>
  );
}
