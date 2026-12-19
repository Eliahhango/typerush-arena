import {
  SpeakerHigh,
  SpeakerSlash,
  Garage,
  Gauge,
  Timer,
  Money,
  CarProfile,
  Trophy,
  Sparkle,
  UserCircle,
  FlagCheckered,
  ArrowLeft,
  UserPlus
} from "@phosphor-icons/react";

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
}

export default function TopHud({
  isDemo = false,
  wpm,
  rank = 5,
  gapMeters = 0,
  phase = "lobby",
  cash,
  progress,
  elapsedSec,
  soundOn,
  user,
  onGoHome,
  onDemoSignUp,
  onToggleSound,
  onOpenGarage,
  onOpenStories,
  onOpenLeagues,
  onOpenProfile
}) {
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  const showRank = phase === "racing" || phase === "finished";
  const gapLabel = gapMeters > 0 ? `+${gapMeters}m` : `${gapMeters}m`;

  const handleHomeLink = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onGoHome?.();
  };

  return (
    <header className="hud-top">
      <div className="hud-group">
        {isDemo && (
          <>
            <a
              href="/"
              className="hud-brand-link"
              onClick={handleHomeLink}
              title="Back to TypeRush Arena Home"
            >
              <span className="hud-brand-crest">
                <FlagCheckered size={16} weight="duotone" />
              </span>
              <span className="hud-brand-name">
                Type<span>Rush</span>
              </span>
            </a>

            <a
              href="/"
              className="hud-btn-home"
              onClick={handleHomeLink}
              title="Return to Homepage"
            >
              <ArrowLeft size={14} weight="bold" />
              <span className="hide-sm">Back to Home</span>
            </a>
          </>
        )}

        <div className="hud-pill hud-wpm" title="Live speed">
          <Gauge size={17} weight="duotone" className="hud-ico accent-teal" />
          <span className="hud-num">{Math.round(wpm)}</span>
          <span className="hud-unit">WPM</span>
        </div>

        {showRank && (
          <div
            className={`hud-pill hud-rank ${rank === 1 ? "is-first" : ""}`}
            title={rank === 1 ? "Lead ahead of #2" : "Gap to #1 leader"}
          >
            <Trophy size={15} weight="duotone" />
            <span className="hud-rank-val">#{rank}</span>
            {phase === "racing" && <span className="hud-gap">{gapLabel}</span>}
          </div>
        )}

        {!isDemo && (
          <div className="hud-pill hud-cash" title="Bank balance">
            <Money size={16} weight="duotone" className="accent-teal" />
            <span className="hud-num-sm">${cash.toLocaleString()}</span>
          </div>
        )}
      </div>

      <div className="hud-center" title={`Race progress: ${pct}%`}>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
          <div className="progress-car-marker" style={{ left: `calc(${pct}% - 10px)` }}>
            <CarProfile size={13} weight="fill" />
          </div>
        </div>
        <span className="progress-pct">{pct}%</span>
      </div>

      <div className="hud-group">
        {isDemo ? (
          <>
            <button type="button" className="hud-btn-garage" onClick={onOpenGarage} title="Demo Garage">
              <Garage size={15} weight="duotone" />
              <span className="hide-sm">Garage</span>
            </button>
            <button
              type="button"
              className="hud-btn-signup"
              onClick={onDemoSignUp}
              title="Create an account to unlock Online Multiplayer & Leagues"
            >
              <UserPlus size={14} weight="bold" />
              <span className="hide-sm">Create Account</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" className="hud-btn-garage" onClick={onOpenStories} title="Stories">
              <Sparkle size={15} weight="duotone" className="accent-teal" />
              <span className="hide-sm">Stories</span>
            </button>
            <button type="button" className="hud-btn-garage" onClick={onOpenLeagues} title="Leagues & Tournaments">
              <Trophy size={15} weight="duotone" className="accent-amber" />
              <span className="hide-sm">Leagues</span>
            </button>
            <button type="button" className="hud-btn-garage" onClick={onOpenGarage} title="Showroom Garage">
              <Garage size={15} weight="duotone" />
              <span className="hide-sm">Garage</span>
            </button>
            {user && (
              <button type="button" className="hud-btn-garage" onClick={onOpenProfile} title="Driver Profile">
                <UserCircle size={15} weight="duotone" className="accent-sky" />
                <span className="hide-sm">{user.username}</span>
              </button>
            )}
          </>
        )}

        <button
          type="button"
          className="hud-btn-icon"
          onClick={onToggleSound}
          title={soundOn ? "Mute sound" : "Unmute sound"}
          aria-label="Toggle Sound"
        >
          {soundOn ? <SpeakerHigh size={17} weight="duotone" /> : <SpeakerSlash size={17} weight="duotone" />}
        </button>
        <div className="hud-pill hud-timer" title="Elapsed race time">
          <Timer size={16} weight="duotone" className="hud-ico accent-sky" />
          <span className="hud-mono">{formatTimer(elapsedSec)}</span>
        </div>
      </div>
    </header>
  );
}
