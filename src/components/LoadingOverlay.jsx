// Game-specific racing loading animations for every lifecycle stage
import { FlagCheckered, ShieldCheck } from "@phosphor-icons/react";

const STAGE_COPY = {
  boot: {
    title: "Warming Up Engines",
    subtitle: "Preparing track lighting, cars, and telemetry…",
    lights: "red"
  },
  auth: {
    title: "Checking Pit Pass",
    subtitle: "Verifying your driver credentials and profile…",
    lights: "amber"
  },
  create_room: {
    title: "Building Race Lobby",
    subtitle: "Generating your unique invitation code and opening the grid…",
    lights: "amber"
  },
  join_room: {
    title: "Joining Starting Grid",
    subtitle: "Syncing room state and racer telemetry…",
    lights: "amber"
  },
  waiting: {
    title: "Waiting for Racers",
    subtitle: "Share your room code — host can launch when ready.",
    lights: "red"
  },
  loading_track: {
    title: "Loading Circuit",
    subtitle: "Streaming asphalt surface, weather, and opponent vehicles…",
    lights: "amber"
  },
  starting: {
    title: "Lights Out!",
    subtitle: "Hold your home row — race starts on green.",
    lights: "green"
  },
  results: {
    title: "Validating Results",
    subtitle: "Storing standings, league points, XP, and race rewards…",
    lights: "green"
  }
};

export default function LoadingOverlay({ stage = "boot", detail = "", inline = false }) {
  const copy = STAGE_COPY[stage] || STAGE_COPY.boot;

  // Dedicated motorsport Pit Pass checkpoint animation for authentication
  if (stage === "auth") {
    return (
      <div className={inline ? "pitpass-inline" : "loader-overlay"} role="status" aria-live="polite">
        <div className="pitpass-box">
          <div className="pitpass-emblem" aria-hidden="true">
            <div className="pitpass-scan-line" />
            <ShieldCheck size={28} weight="duotone" />
          </div>

          <div className="pitpass-copy">
            <span className="pitpass-eyebrow">PIT PASS CHECKPOINT</span>
            <h3>{copy.title}</h3>
            <p>{detail || copy.subtitle}</p>
          </div>

          <div className="pitpass-bar" aria-hidden="true">
            <span className="pitpass-bar-beam" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${inline ? "loader-inline" : "loader-overlay"} ${!inline && stage === "boot" ? "is-boot-stage" : ""}`}
      role="status"
      aria-live="polite"
    >
      {!inline && stage === "boot" && (
        <div className="loader-boot-bg" aria-hidden="true">
          <img
            src="/images/hero-highway.webp"
            alt=""
            width={1344}
            height={756}
            decoding="async"
          />
        </div>
      )}
      <div className="loader-card">
        <div className="loader-lights" aria-hidden="true">
          <span className="ll-dot on red" />
          <span className={`ll-dot ${copy.lights === "amber" || copy.lights === "green" ? "on amber" : ""}`} />
          <span className={`ll-dot ${copy.lights === "green" ? "on green" : ""}`} />
        </div>

        <div className="loader-track" aria-hidden="true">
          <div className="loader-dashes" />
          <div className="loader-racer">
            <FlagCheckered size={18} weight="duotone" />
          </div>
        </div>

        <h3>{copy.title}</h3>
        <p>{detail || copy.subtitle}</p>
      </div>
    </div>
  );
}
