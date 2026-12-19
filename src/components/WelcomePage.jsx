import { useState } from "react";
import {
  FlagCheckered,
  Users,
  Trophy,
  Sparkle,
  Lightning,
  ShieldCheck,
  ArrowRight,
  Play,
  X,
  Gauge,
  Crown,
  Key,
  ChartLineUp,
  SlidersHorizontal
} from "@phosphor-icons/react";
import { api, setToken } from "../services/api";
import LoadingOverlay from "./LoadingOverlay";
import "../welcome.css";

const DIVISIONS = [
  { name: "Bronze", range: "0 – 199 LP", color: "#cd7f32" },
  { name: "Silver", range: "200 – 499 LP", color: "#cbd5e1" },
  { name: "Gold", range: "500 – 899 LP", color: "#fbbf24" },
  { name: "Platinum", range: "900 – 1,399 LP", color: "#38bdf8" },
  { name: "Diamond", range: "1,400 – 1,999 LP", color: "#a855f7" },
  { name: "Apex", range: "2,000+ LP", color: "#2dd4bf" }
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Create an Account",
    desc: "Register your driver profile with secure credentials and enter Bronze Division with starter garage funds."
  },
  {
    step: "02",
    title: "Create or Join a Race",
    desc: "Open a private lobby to generate a unique 4-character invitation code, or enter a host's code to join."
  },
  {
    step: "03",
    title: "Prepare the Grid",
    desc: "Hosts oversee the 5-lane lineup, remove AFK participants before launch, and choose whether to fill empty lanes with bots."
  },
  {
    step: "04",
    title: "Compete Live",
    desc: "Hold your home row until green, maintain clean streaks to charge Nitro, and race head-to-head across wet night circuits."
  },
  {
    step: "05",
    title: "Climb the Leagues",
    desc: "Earn League Points, race cash, XP, and achievements — unlock higher-powered cars and compete in multi-round tournaments."
  }
];

export default function WelcomePage({ onAuthenticated, onGuestPlay }) {
  const [authMode, setAuthMode] = useState(null); // null | "login" | "register"
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const openAuth = (mode) => {
    setError("");
    setAuthMode(mode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data =
        authMode === "register"
          ? await api.register({ username: username.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });

      setToken(data.token);
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wp-shell">
      {/* Sticky Glass Header */}
      <header className="wp-header">
        <div className="wp-header-inner">
          <a href="#top" className="wp-brand">
            <span className="wp-brand-crest">
              <FlagCheckered size={20} weight="duotone" />
            </span>
            <span className="wp-brand-text">
              Type<span>Rush</span>
              <small>ARENA</small>
            </span>
          </a>

          <nav className="wp-nav-links" aria-label="Primary">
            <a href="#racing">Racing Physics</a>
            <a href="#multiplayer">Multiplayer</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#leagues">Leagues</a>
            <a href="#community">Community</a>
          </nav>

          <div className="wp-header-actions">
            <button type="button" className="wp-btn-ghost" onClick={() => openAuth("login")}>
              Sign In
            </button>
            <button type="button" className="wp-btn-primary" onClick={() => openAuth("register")}>
              Create Account
            </button>
          </div>
        </div>
      </header>

      {/* Full-Bleed Cinematic Hero */}
      <section id="top" className="wp-hero" aria-label="Introduction">
        <div className="wp-hero-media" aria-hidden="true">
          <img
            src="/images/hero-highway.jpg"
            alt=""
            className="wp-hero-img"
            loading="eager"
            decoding="async"
          />
          <div className="wp-hero-scrim" />
          <div className="wp-hero-bottom-fade" />
        </div>

        <div className="wp-container wp-hero-content">
          <div className="wp-hero-copy">
            <div className="wp-eyebrow">
              <span className="wp-live-dot" />
              <span>Competitive Multiplayer Typing Motorsport</span>
            </div>

            <h1>
              Type Faster.
              <br />
              <span>Race Real Players.</span>
              <br />
              Climb the Leagues.
            </h1>

            <p className="wp-hero-desc">
              Every keystroke drives your vehicle down a 5-lane circuit in real time. Create
              private race lobbies with invitation codes, master smooth braking and Nitro bursts,
              and progress from Bronze to Apex division.
            </p>

            <div className="wp-hero-cta">
              <button type="button" className="wp-btn-cta" onClick={() => openAuth("register")}>
                <span>Create Free Account</span>
                <ArrowRight size={18} weight="bold" />
              </button>
              <button type="button" className="wp-btn-secondary" onClick={() => openAuth("login")}>
                <span>Sign In</span>
              </button>
              <button type="button" className="wp-btn-demo" onClick={onGuestPlay}>
                <Play size={14} weight="fill" />
                <span>Try Solo Demo</span>
              </button>
            </div>
          </div>

          {/* Factual Platform Specs Strip */}
          <div className="wp-spec-strip" aria-label="Platform capabilities">
            <div className="wp-spec-item">
              <span className="wp-spec-k">GRID FORMAT</span>
              <strong className="wp-spec-v">5-Lane Live Circuits</strong>
            </div>
            <div className="wp-spec-item">
              <span className="wp-spec-k">COMPETITION</span>
              <strong className="wp-spec-v">6 Ranked Divisions</strong>
            </div>
            <div className="wp-spec-item">
              <span className="wp-spec-k">GARAGE FLEET</span>
              <strong className="wp-spec-v">6 Performance Vehicles</strong>
            </div>
            <div className="wp-spec-item">
              <span className="wp-spec-k">ENVIRONMENTS</span>
              <strong className="wp-spec-v">Rainy · Sunset · Neon</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Racing Experience (Photo Left + Editorial Right) */}
      <section id="racing" className="wp-section">
        <div className="wp-container wp-split">
          <div className="wp-media-frame">
            <img
              src="/images/track-physics.jpg"
              alt="Sports car accelerating down a rain-lit night race circuit"
              loading="lazy"
              decoding="async"
            />
            <div className="wp-media-caption">
              <Gauge size={15} weight="duotone" />
              <span>Velocity-driven acceleration · Wet asphalt reflections · Dynamic Nitro surge</span>
            </div>
          </div>

          <div className="wp-split-copy">
            <span className="wp-section-tag">01 / Racing Physics</span>
            <h2>Built to feel like driving, not filling out a form.</h2>
            <p>
              Vehicles launch cleanly from behind the checkered start line with damped suspension,
              realistic acceleration, and responsive brake-light feedback the instant you slip on a
              key. Chain clean keystrokes to charge your Nitro meter and surge ahead on the
              straightaways.
            </p>

            <ul className="wp-feature-list">
              <li>
                <Lightning size={17} weight="duotone" />
                <div>
                  <strong>Price-Scaled Vehicle Performance</strong>
                  <span>
                    Upgrade from Coral GT to Phantom X for stronger acceleration, faster Nitro
                    charge rates, custom exhaust flames, and distinct engine pitch.
                  </span>
                </div>
              </li>
              <li>
                <SlidersHorizontal size={17} weight="duotone" />
                <div>
                  <strong>Dynamic Weather &amp; Telemetry</strong>
                  <span>
                    Race across Rainy Night, Sunset Highway, and Neon City with live WPM gauges,
                    personal-best ghost pacers, and post-race speed curves.
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section 2: Multiplayer Lobbies (Editorial Left + Structured Lobby Preview Right) */}
      <section id="multiplayer" className="wp-section wp-section-alt">
        <div className="wp-container wp-split wp-split-reverse">
          <div className="wp-split-copy">
            <span className="wp-section-tag">02 / Multiplayer Lobbies</span>
            <h2>Structured lobbies with full host control.</h2>
            <p>
              Start a private room in one click, share your unique 4-character invitation code, and
              watch registered racers lock into the starting grid in real time. Server-enforced
              permissions keep every race fair from lobby setup to checkered flag.
            </p>

            <ul className="wp-feature-list">
              <li>
                <Key size={17} weight="duotone" />
                <div>
                  <strong>Instant Invitation Codes</strong>
                  <span>
                    Validated room joining prevents duplicate entries, expired codes, or late
                    intrusions after countdown begins.
                  </span>
                </div>
              </li>
              <li>
                <Crown size={17} weight="duotone" />
                <div>
                  <strong>Authoritative Host Permissions</strong>
                  <span>
                    Only the race creator can remove AFK participants before launch, toggle AI bot
                    fill for open lanes, and start the countdown.
                  </span>
                </div>
              </li>
            </ul>
          </div>

          {/* Crisp Architectural Lobby Preview */}
          <div className="wp-lobby-preview" aria-label="Multiplayer lobby capabilities">
            <div className="wp-lp-head">
              <div>
                <span className="wp-lp-label">PRIVATE RACE LOBBY</span>
                <strong>Synchronized 5-Lane Grid</strong>
              </div>
              <span className="wp-lp-code">INVITE CODE</span>
            </div>

            <div className="wp-lp-rows">
              <div className="wp-lp-row is-host">
                <span className="wp-lp-dot teal" />
                <div className="wp-lp-info">
                  <strong>Race Creator</strong>
                  <small>Controls lobby start, bot fill &amp; participant removal</small>
                </div>
                <span className="wp-lp-tag gold">HOST</span>
              </div>
              <div className="wp-lp-row">
                <span className="wp-lp-dot sky" />
                <div className="wp-lp-info">
                  <strong>Invited Participants</strong>
                  <small>Join via 4-character code · Real-time WebSocket sync</small>
                </div>
                <span className="wp-lp-tag">READY</span>
              </div>
              <div className="wp-lp-row">
                <span className="wp-lp-dot slate" />
                <div className="wp-lp-info">
                  <strong>Optional AI Grid Fill</strong>
                  <small>Automatically fills remaining open lanes on launch</small>
                </div>
                <span className="wp-lp-tag muted">TOGGLE</span>
              </div>
            </div>

            <div className="wp-lp-foot">
              <ShieldCheck size={15} weight="duotone" />
              <span>Server-validated sessions · Synchronized countdown &amp; standings</span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: How It Works */}
      <section id="how-it-works" className="wp-section">
        <div className="wp-container">
          <div className="wp-section-head">
            <span className="wp-section-tag">03 / How It Works</span>
            <h2>From sign-up to checkered flag in five steps.</h2>
          </div>

          <ol className="wp-steps-grid">
            {HOW_IT_WORKS.map((item) => (
              <li key={item.step} className="wp-step-item">
                <span className="wp-step-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Section 4: Competitive Experience (Image-Backed Band) */}
      <section id="leagues" className="wp-competitive">
        <div className="wp-comp-media" aria-hidden="true">
          <img
            src="/images/grid-leagues.jpg"
            alt=""
            loading="lazy"
            decoding="async"
          />
          <div className="wp-comp-scrim" />
        </div>

        <div className="wp-container wp-comp-inner">
          <div className="wp-comp-copy">
            <span className="wp-section-tag">04 / Competitive Progression</span>
            <h2>Ranked leagues, tournaments &amp; live leaderboards.</h2>
            <p>
              Every completed race feeds directly into your competitive career. Gain League Points
              for podium finishes, speed, and accuracy to earn promotion across six divisions — or
              organize multi-round elimination tournaments with friends.
            </p>

            <div className="wp-comp-pillars">
              <div className="wp-pillar">
                <Trophy size={18} weight="duotone" />
                <div>
                  <strong>Creator Tournaments</strong>
                  <span>Host 4, 8, or 16-player brackets with round-by-round elimination.</span>
                </div>
              </div>
              <div className="wp-pillar">
                <Users size={18} weight="duotone" />
                <div>
                  <strong>Three Leaderboard Scopes</strong>
                  <span>Compare standings globally, inside your division, or against friends.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="wp-division-board" aria-label="Competitive divisions">
            <div className="wp-div-head">
              <span>COMPETITIVE DIVISIONS</span>
              <span>PROMOTION THRESHOLDS</span>
            </div>
            <div className="wp-div-list">
              {DIVISIONS.map((div) => (
                <div key={div.name} className="wp-div-row">
                  <div className="wp-div-name">
                    <span className="wp-div-swatch" style={{ background: div.color }} />
                    <strong>{div.name}</strong>
                  </div>
                  <span className="wp-div-lp">{div.range}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Community & Profiles */}
      <section id="community" className="wp-section">
        <div className="wp-container">
          <div className="wp-section-head">
            <span className="wp-section-tag">05 / Community &amp; Telemetry</span>
            <h2>Share your victories. Track every millisecond.</h2>
          </div>

          <div className="wp-comm-grid">
            <article className="wp-comm-panel">
              <div className="wp-comm-icon teal">
                <Sparkle size={22} weight="duotone" />
              </div>
              <h3>Unlimited Racing Stories</h3>
              <p>
                Publish race updates, personal best milestones, open challenges, and typing tips to
                the community feed. Choose between 24-hour highlights or permanent posts, complete
                with viewer counts, likes, and creator controls.
              </p>
              <div className="wp-comm-tags">
                <span>Race Updates</span>
                <span>Achievements</span>
                <span>24h or Permanent</span>
                <span>View &amp; Like Tracking</span>
              </div>
            </article>

            <article className="wp-comm-panel">
              <div className="wp-comm-icon sky">
                <ChartLineUp size={22} weight="duotone" />
              </div>
              <h3>Driver Profiles &amp; Career Analytics</h3>
              <p>
                Every account tracks win/loss records, average and peak WPM, accuracy trends,
                missed-key diagnostics, unlockable achievements, and a full persistent race history
                linked directly to your division ranking.
              </p>
              <div className="wp-comm-tags">
                <span>WPM Speed Curves</span>
                <span>Missed Keys</span>
                <span>Win / Loss Record</span>
                <span>Achievements</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="wp-closing">
        <div className="wp-container wp-closing-box">
          <div className="wp-closing-copy">
            <span className="wp-section-tag">Ready on the Grid</span>
            <h2>Take your place at the starting line.</h2>
            <p>
              Create a free account to unlock multiplayer lobbies, league progression, garage
              upgrades, and community stories — or jump straight into the solo demo.
            </p>
          </div>

          <div className="wp-closing-actions">
            <button type="button" className="wp-btn-cta" onClick={() => openAuth("register")}>
              <span>Create Free Account</span>
              <ArrowRight size={18} weight="bold" />
            </button>
            <button type="button" className="wp-btn-secondary" onClick={onGuestPlay}>
              <Play size={14} weight="fill" />
              <span>Try Solo Demo</span>
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="wp-footer">
        <div className="wp-container wp-footer-inner">
          <div className="wp-brand">
            <span className="wp-brand-crest sm">
              <FlagCheckered size={16} weight="duotone" />
            </span>
            <span className="wp-brand-text sm">
              Type<span>Rush</span> Arena
            </span>
          </div>
          <div className="wp-footer-links">
            <a href="#racing">Physics</a>
            <a href="#multiplayer">Multiplayer</a>
            <a href="#leagues">Leagues</a>
            <a href="#community">Community</a>
            <button type="button" onClick={() => openAuth("login")}>Sign In</button>
          </div>
        </div>
      </footer>

      {/* Auth Modal (100% preserved working backend auth) */}
      {authMode && (
        <div className="overlay wp-auth-overlay" onClick={() => !submitting && setAuthMode(null)}>
          <div className="glass-card auth-card" onClick={(e) => e.stopPropagation()}>
            <div className="auth-head">
              <div>
                <h2>{authMode === "register" ? "Create Driver Account" : "Sign In to TypeRush"}</h2>
                <p>
                  {authMode === "register"
                    ? "Start in Bronze Division with $1,500 starter garage funds."
                    : "Access multiplayer lobbies, leagues, stories, and career stats."}
                </p>
              </div>
              <button
                type="button"
                className="icon-close"
                onClick={() => setAuthMode(null)}
                aria-label="Close authentication modal"
              >
                <X size={17} weight="bold" />
              </button>
            </div>

            {submitting ? (
              <LoadingOverlay stage="auth" inline />
            ) : (
              <form className="auth-form" onSubmit={handleSubmit}>
                {authMode === "register" && (
                  <label className="auth-field">
                    <span>Driver Username</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={20}
                      placeholder="e.g. ApexRacer"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </label>
                )}

                <label className="auth-field">
                  <span>{authMode === "register" ? "Email Address" : "Email or Username"}</span>
                  <input
                    type={authMode === "register" ? "email" : "text"}
                    required
                    placeholder={
                      authMode === "register" ? "you@example.com" : "you@example.com or username"
                    }
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>

                <label className="auth-field">
                  <span>Password</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>

                {error && <div className="auth-error">{error}</div>}

                <button type="submit" className="btn-start auth-submit">
                  <span>{authMode === "register" ? "Create Account & Enter Lobby" : "Sign In"}</span>
                  <ArrowRight size={17} weight="bold" />
                </button>

                <p className="auth-switch">
                  {authMode === "register" ? "Already have an account?" : "New to TypeRush Arena?"}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setAuthMode(authMode === "register" ? "login" : "register");
                    }}
                  >
                    {authMode === "register" ? "Sign In" : "Create Account"}
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
