import { useEffect, useRef, useState } from "react";
import {
  FlagCheckered,
  Users,
  Trophy,
  Sparkle,
  Lightning,
  ArrowRight,
  Play,
  X,
  Crown,
  Key,
  ChartLineUp,
  SlidersHorizontal,
  UserCircle,
  EnvelopeSimple,
  LockSimple,
  Money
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
    desc: "Set up your driver profile and enter the racing arena."
  },
  {
    step: "02",
    title: "Create or Join a Race",
    desc: "Start a private race or join using an invitation code."
  },
  {
    step: "03",
    title: "Prepare the Grid",
    desc: "Invite friends and get everyone ready."
  },
  {
    step: "04",
    title: "Compete Live",
    desc: "Race against other players using your typing speed."
  },
  {
    step: "05",
    title: "Climb the Leagues",
    desc: "Earn points, unlock rewards, and improve your ranking."
  }
];

export default function WelcomePage({
  initialAuthMode = null,
  onClearInitialAuth,
  onAuthenticated,
  onGuestPlay
}) {
  const [authMode, setAuthMode] = useState(initialAuthMode); // null | "login" | "register"
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const shellRef = useRef(null);

  useEffect(() => {
    if (initialAuthMode) {
      setAuthMode(initialAuthMode);
      onClearInitialAuth?.();
    }
  }, [initialAuthMode, onClearInitialAuth]);

  // Smooth scroll-triggered reveal transitions across homepage sections
  useEffect(() => {
    const root = shellRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const targets = root.querySelectorAll(".wp-reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { root, threshold: 0.14 }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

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
    <div ref={shellRef} className="wp-shell">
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
            <a href="#racing">Racing</a>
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
            src="/images/hero-highway.webp"
            alt=""
            width={1344}
            height={756}
            className="wp-hero-img"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <div className="wp-hero-scrim" />
          <div className="wp-hero-bottom-fade" />
        </div>

        <div className="wp-container wp-hero-content">
          <div className="wp-hero-copy">
            <h1>
              Type Faster.
              <br />
              <span>Race Real Players.</span>
              <br />
              Climb the Leagues.
            </h1>

            <p className="wp-hero-desc">
              Compete in real-time typing races, challenge friends, unlock faster vehicles, and
              rise through competitive leagues.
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
        </div>
      </section>

      {/* Section 1: Racing */}
      <section id="racing" className="wp-section wp-reveal">
        <div className="wp-container wp-split">
          <div className="wp-media-frame">
            <img
              src="/images/track-physics.webp"
              alt="Sports car accelerating down a rain-lit night race circuit"
              width={1344}
              height={756}
              loading="lazy"
              decoding="async"
            />
          </div>

          <div className="wp-split-copy">
            <h2>Built to Feel Like Driving.</h2>
            <p>
              Experience responsive vehicle movement, realistic acceleration, Nitro boosts, and
              dynamic racing environments.
            </p>

            <ul className="wp-feature-list">
              <li>
                <Lightning size={18} weight="duotone" />
                <div>
                  <strong>Vehicle Upgrades</strong>
                  <span>Unlock faster cars with stronger acceleration and Nitro boosts.</span>
                </div>
              </li>
              <li>
                <SlidersHorizontal size={18} weight="duotone" />
                <div>
                  <strong>Dynamic Racing Environments</strong>
                  <span>Race across Rainy Night, Sunset, and Neon City tracks.</span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section 2: Multiplayer */}
      <section id="multiplayer" className="wp-section wp-section-alt wp-reveal">
        <div className="wp-container wp-split wp-split-reverse">
          <div className="wp-split-copy">
            <h2>Create Races. Invite Friends. Compete.</h2>
            <p>
              Create private race rooms, share invitation codes, manage participants, and start
              competing together.
            </p>

            <ul className="wp-feature-list">
              <li>
                <Key size={18} weight="duotone" />
                <div>
                  <strong>Easy Race Invitations</strong>
                  <span>Share a 4-character room code so friends can join your lobby.</span>
                </div>
              </li>
              <li>
                <Crown size={18} weight="duotone" />
                <div>
                  <strong>Race Host Controls</strong>
                  <span>Review joined racers, remove inactive players, and start the race.</span>
                </div>
              </li>
            </ul>
          </div>

          {/* Clean Visual Lobby Preview */}
          <div className="wp-lobby-preview" aria-label="Private race lobby preview">
            <div className="wp-lp-head">
              <strong>Race Lobby</strong>
              <span className="wp-lp-code">CODE · R7KQ</span>
            </div>

            <div className="wp-lp-rows">
              <div className="wp-lp-row is-host">
                <span className="wp-lp-dot teal" />
                <div className="wp-lp-info">
                  <strong>Race Creator</strong>
                  <small>Starts race &amp; manages participants</small>
                </div>
                <span className="wp-lp-tag gold">Host</span>
              </div>
              <div className="wp-lp-row">
                <span className="wp-lp-dot sky" />
                <div className="wp-lp-info">
                  <strong>Invited Friends</strong>
                  <small>Joined via invitation code</small>
                </div>
                <span className="wp-lp-tag">Ready</span>
              </div>
              <div className="wp-lp-row">
                <span className="wp-lp-dot slate" />
                <div className="wp-lp-info">
                  <strong>Open Starting Slots</strong>
                  <small>Up to 5 racers on the grid</small>
                </div>
                <span className="wp-lp-tag muted">Open</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: How It Works */}
      <section id="how-it-works" className="wp-section wp-reveal">
        <div className="wp-container">
          <div className="wp-section-head">
            <h2>How It Works</h2>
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

      {/* Section 4: Competitive Progression */}
      <section id="leagues" className="wp-competitive wp-reveal">
        <div className="wp-comp-media" aria-hidden="true">
          <img
            src="/images/grid-leagues.webp"
            alt=""
            width={1344}
            height={756}
            loading="lazy"
            decoding="async"
          />
          <div className="wp-comp-scrim" />
        </div>

        <div className="wp-container wp-comp-inner">
          <div className="wp-comp-copy">
            <h2>Compete. Earn Points. Climb the Rankings.</h2>
            <p>
              Win races, earn League Points, unlock rewards, and advance through six competitive
              divisions.
            </p>

            <div className="wp-comp-pillars">
              <div className="wp-pillar">
                <Trophy size={18} weight="duotone" />
                <div>
                  <strong>Creator Tournaments</strong>
                  <span>Organize multi-round elimination brackets.</span>
                </div>
              </div>
              <div className="wp-pillar">
                <Users size={18} weight="duotone" />
                <div>
                  <strong>Global &amp; Friends Leaderboards</strong>
                  <span>Compare rankings globally, in your division, or with friends.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="wp-division-board" aria-label="Six competitive divisions">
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

      {/* Section 5: Community */}
      <section id="community" className="wp-section wp-reveal">
        <div className="wp-container">
          <div className="wp-section-head">
            <h2>Your Racing Journey, Shared.</h2>
          </div>

          <div className="wp-comm-grid">
            <article className="wp-comm-panel">
              <div className="wp-comm-icon teal">
                <Sparkle size={22} weight="duotone" />
              </div>
              <h3>Racing Stories</h3>
              <p>
                Share victories, achievements, challenges, and updates with the racing community.
              </p>
              <div className="wp-comm-tags">
                <span>24h or Permanent</span>
                <span>Likes &amp; Views</span>
              </div>
            </article>

            <article className="wp-comm-panel">
              <div className="wp-comm-icon sky">
                <ChartLineUp size={22} weight="duotone" />
              </div>
              <h3>Driver Profiles</h3>
              <p>
                Track your racing history, performance, achievements, and competitive progress.
              </p>
              <div className="wp-comm-tags">
                <span>Race History</span>
                <span>Achievements</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="wp-closing wp-reveal">
        <div className="wp-container wp-closing-box">
          <div className="wp-closing-media" aria-hidden="true">
            <img
              src="/images/closing-grid.webp"
              alt=""
              width={1280}
              height={548}
              loading="lazy"
              decoding="async"
            />
            <div className="wp-closing-scrim" />
          </div>

          <div className="wp-closing-copy">
            <h2>Ready on the Grid?</h2>
            <p>Create your account and start competing today.</p>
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

      {/* Minimal Footer */}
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
            <button type="button" onClick={() => openAuth("login")}>Sign In</button>
            <button type="button" onClick={() => openAuth("register")}>Create Account</button>
          </div>
        </div>
      </footer>

      {/* Auth Modal — Motorsport Pit Pass Checkpoint */}
      {authMode && (
        <div className="overlay wp-auth-overlay" onClick={() => !submitting && setAuthMode(null)}>
          <div
            className="wp-auth-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wp-auth-accent-line" aria-hidden="true" />

            <div className="wp-auth-head">
              <div className="wp-auth-title-wrap">
                <span className="wp-auth-crest" aria-hidden="true">
                  <FlagCheckered size={19} weight="duotone" />
                </span>
                <div>
                  <h2 id="auth-modal-title">
                    {authMode === "register" ? "Create Driver Account" : "Sign In to TypeRush"}
                  </h2>
                  <p>
                    {authMode === "register"
                      ? "Start in Bronze Division with $1,500 starter garage funds."
                      : "Access multiplayer lobbies, leagues, stories, and career stats."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-close"
                disabled={submitting}
                onClick={() => setAuthMode(null)}
                aria-label="Close authentication modal"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            {authMode === "register" && !submitting && (
              <div className="wp-starter-strip" aria-label="Starter account benefits">
                <div className="wp-starter-pill">
                  <span className="wp-starter-dot" />
                  <span className="wp-starter-k">Division</span>
                  <strong>Bronze</strong>
                </div>
                <div className="wp-starter-pill">
                  <Money size={14} weight="duotone" className="accent-teal" />
                  <span className="wp-starter-k">Garage Funds</span>
                  <strong className="mono">$1,500</strong>
                </div>
              </div>
            )}

            {submitting ? (
              <LoadingOverlay stage="auth" inline />
            ) : (
              <form className="wp-auth-form" onSubmit={handleSubmit}>
                {authMode === "register" && (
                  <label className="wp-auth-field">
                    <span>Driver Username</span>
                    <div className="wp-input-wrap">
                      <UserCircle size={17} weight="duotone" className="wp-input-ico" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={20}
                        disabled={submitting}
                        placeholder="e.g. ApexRacer"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                      />
                    </div>
                  </label>
                )}

                <label className="wp-auth-field">
                  <span>{authMode === "register" ? "Email Address" : "Email or Username"}</span>
                  <div className="wp-input-wrap">
                    <EnvelopeSimple size={17} weight="duotone" className="wp-input-ico" />
                    <input
                      type={authMode === "register" ? "email" : "text"}
                      required
                      disabled={submitting}
                      placeholder={
                        authMode === "register" ? "you@example.com" : "you@example.com or username"
                      }
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </label>

                <label className="wp-auth-field">
                  <span>Password</span>
                  <div className="wp-input-wrap">
                    <LockSimple size={17} weight="duotone" className="wp-input-ico" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      disabled={submitting}
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </label>

                {error && <div className="auth-error">{error}</div>}

                <button type="submit" className="wp-btn-cta wp-auth-submit" disabled={submitting}>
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
