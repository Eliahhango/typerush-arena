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
  X
} from "@phosphor-icons/react";
import { api, setToken } from "../services/api";
import LoadingOverlay from "./LoadingOverlay";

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
    <div className="welcome-page">
      <div className="welcome-glow" aria-hidden="true" />

      {/* Top Navigation */}
      <nav className="welcome-nav">
        <div className="welcome-brand">
          <div className="brand-mark sm">
            <FlagCheckered size={20} weight="duotone" />
          </div>
          <span className="welcome-wordmark">
            Type<span>Rush</span> Arena
          </span>
        </div>

        <div className="welcome-nav-actions">
          <button type="button" className="w-btn-ghost" onClick={() => openAuth("login")}>
            Sign In
          </button>
          <button type="button" className="w-btn-primary" onClick={() => openAuth("register")}>
            Create Account
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="welcome-main">
        <div className="welcome-hero">
          <span className="hero-pill">
            <Sparkle size={14} weight="duotone" /> Competitive Multiplayer Typing Racer
          </span>
          <h1>
            Type Faster. <span>Race Real Players.</span> Climb the Leagues.
          </h1>
          <p>
            Experience smooth side-view highway racing fueled by your keyboard. Create private
            race lobbies with invite codes, compete in leagues and tournaments, unlock
            high-powered vehicles, and share unlimited stories with the racing community.
          </p>

          <div className="hero-cta">
            <button type="button" className="w-btn-cta" onClick={() => openAuth("register")}>
              <span>Get Started Free</span>
              <ArrowRight size={18} weight="bold" />
            </button>
            <button type="button" className="w-btn-outline" onClick={() => openAuth("login")}>
              <span>Sign In</span>
            </button>
            <button type="button" className="w-btn-link" onClick={onGuestPlay}>
              <Play size={14} weight="fill" /> Try Solo Demo
            </button>
          </div>
        </div>

        {/* Feature Grid */}
        <section className="welcome-features" aria-label="Platform Features">
          <article className="wf-card">
            <div className="wf-icon teal">
              <Users size={22} weight="duotone" />
            </div>
            <h3>Creator-Controlled Lobbies</h3>
            <p>
              Create a room, share your unique 4-letter invite code, manage your starting grid,
              remove AFK participants, and launch when everyone is ready.
            </p>
          </article>

          <article className="wf-card">
            <div className="wf-icon amber">
              <Trophy size={22} weight="duotone" />
            </div>
            <h3>Leagues &amp; Tournaments</h3>
            <p>
              Rise from Bronze to Apex division with real promotion/demotion points, organized
              multi-round tournaments, and global, league &amp; friends leaderboards.
            </p>
          </article>

          <article className="wf-card">
            <div className="wf-icon sky">
              <Lightning size={22} weight="duotone" />
            </div>
            <h3>Realistic Vehicle Physics</h3>
            <p>
              Smooth acceleration, wet asphalt reflections, suspension pitch, braking cues,
              nitro boosts, and distinct price-scaled vehicles across 3 weather circuits.
            </p>
          </article>

          <article className="wf-card">
            <div className="wf-icon violet">
              <ShieldCheck size={22} weight="duotone" />
            </div>
            <h3>Unlimited Stories &amp; Profiles</h3>
            <p>
              Publish permanent or 24-hour racing stories, view community highlights, track
              win/loss records, achievements, WPM speed curves, and race history.
            </p>
          </article>
        </section>
      </main>

      {/* Auth Modal */}
      {authMode && (
        <div className="overlay" onClick={() => !submitting && setAuthMode(null)}>
          <div className="glass-card auth-card" onClick={(e) => e.stopPropagation()}>
            <div className="auth-head">
              <div>
                <h2>{authMode === "register" ? "Create Driver Account" : "Welcome Back"}</h2>
                <p>
                  {authMode === "register"
                    ? "Start in Bronze Division with $1,500 starter cash."
                    : "Sign in to access multiplayer lobbies, stories, and leagues."}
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
                    placeholder={authMode === "register" ? "you@example.com" : "you@example.com or username"}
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
