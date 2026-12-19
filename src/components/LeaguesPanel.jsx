import { useCallback, useEffect, useState } from "react";
import { X, Trophy, Medal, Users, Plus, Play, FastForward, UserPlus } from "@phosphor-icons/react";
import { api } from "../services/api";

export default function LeaguesPanel({ user, onUserUpdated, onClose }) {
  const [tab, setTab] = useState("leagues"); // leagues | tournaments | leaderboards
  const [divisions, setDivisions] = useState([]);
  const [scope, setScope] = useState("global");
  const [leaderboard, setLeaderboard] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [friendName, setFriendName] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newMax, setNewMax] = useState(8);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAll = useCallback(async () => {
    setError("");
    try {
      const [lg, lb, tr] = await Promise.all([
        api.getLeagues(),
        api.getLeaderboard(scope),
        api.getTournaments()
      ]);
      setDivisions(lg.divisions || []);
      setLeaderboard(lb.leaderboard || []);
      setTournaments(tr.tournaments || []);
    } catch (err) {
      setError(err.message || "Could not load competitive data.");
    }
  }, [scope]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddFriend = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const res = await api.addFriend(friendName.trim());
      setFriendName("");
      setNotice(`Added ${res.added.username} to your friends list!`);
      onUserUpdated?.(res.user);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateTournament = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.createTournament({ title: newTitle.trim(), maxPlayers: newMax });
      setNewTitle("");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTournamentAction = async (id, action) => {
    setError("");
    try {
      if (action === "join") await api.joinTournament(id);
      if (action === "start") await api.startTournament(id);
      if (action === "advance") await api.advanceTournament(id);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <section className="glass-card panel-card" onClick={(e) => e.stopPropagation()} aria-label="Leagues and Competitions">
        <header className="panel-head is-leagues-head">
          <div className="panel-head-media" aria-hidden="true">
            <img
              src="/images/grid-leagues.webp"
              alt=""
              width={1344}
              height={756}
              loading="lazy"
              decoding="async"
            />
            <div className="panel-head-scrim" />
          </div>
          <div className="panel-title">
            <div className="panel-icon amber">
              <Trophy size={20} weight="duotone" />
            </div>
            <div>
              <h2>Leagues &amp; Competitions</h2>
              <p>Divisions, organized tournaments &amp; global/league/friends rankings</p>
            </div>
          </div>

          <button type="button" className="icon-close" onClick={onClose} aria-label="Close Leagues">
            <X size={17} weight="bold" />
          </button>
        </header>

        <div className="panel-tabs">
          <button type="button" className={`p-tab ${tab === "leagues" ? "active" : ""}`} onClick={() => setTab("leagues")}>
            <Medal size={15} weight="duotone" /> Divisions
          </button>
          <button type="button" className={`p-tab ${tab === "tournaments" ? "active" : ""}`} onClick={() => setTab("tournaments")}>
            <Trophy size={15} weight="duotone" /> Tournaments
          </button>
          <button type="button" className={`p-tab ${tab === "leaderboards" ? "active" : ""}`} onClick={() => setTab("leaderboards")}>
            <Users size={15} weight="duotone" /> Leaderboards
          </button>
        </div>

        {error && <div className="panel-error">{error}</div>}
        {notice && <div className="mp-notice">{notice}</div>}

        <div className="panel-body">
          {tab === "leagues" && (
            <div className="divisions-grid">
              {divisions.map((d) => {
                const isMine = user?.division === d.id;
                return (
                  <div key={d.id} className={`div-card ${isMine ? "is-mine" : ""}`}>
                    <div className="div-top">
                      <span className="div-dot" style={{ background: d.color }} />
                      <strong>{d.name}</strong>
                      {isMine && <span className="mp-tag me">YOUR LEAGUE</span>}
                    </div>
                    <small className="div-range">
                      {d.maxPoints == null || !Number.isFinite(d.maxPoints)
                        ? `${Number(d.minPoints || 0).toLocaleString()}+ LP`
                        : `${Number(d.minPoints || 0).toLocaleString()} – ${Number(d.maxPoints).toLocaleString()} LP`}
                    </small>
                    <div className="div-count">{d.playerCount} racers</div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "tournaments" && (
            <div className="trn-wrap">
              {user && (
                <form className="trn-create" onSubmit={handleCreateTournament}>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={60}
                    placeholder="New tournament title (e.g. Friday Night Cup)…"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                  <select value={newMax} onChange={(e) => setNewMax(Number(e.target.value))}>
                    <option value={4}>4 Players</option>
                    <option value={8}>8 Players</option>
                    <option value={16}>16 Players</option>
                  </select>
                  <button type="submit" className="btn-start sm">
                    <Plus size={14} weight="bold" /> Create
                  </button>
                </form>
              )}

              {tournaments.length === 0 ? (
                <p className="panel-empty">No tournaments yet. Create the first championship!</p>
              ) : (
                <div className="trn-list">
                  {tournaments.map((t) => (
                    <article key={t.id} className="trn-card">
                      <div className="trn-head">
                        <div>
                          <h3>{t.title}</h3>
                          <small>
                            Host: {t.creatorName} · {t.participants.length}/{t.maxPlayers} racers ·{" "}
                            {t.status === "open"
                              ? "Open for registration"
                              : t.status === "active"
                                ? `Round ${t.round} Active`
                                : `Winner: ${t.winnerName}`}
                          </small>
                        </div>
                        <span className={`trn-status ${t.status}`}>{t.status}</span>
                      </div>

                      <div className="trn-actions">
                        {t.status === "open" && !t.hasJoined && user && (
                          <button type="button" className="btn-ghost sm" onClick={() => handleTournamentAction(t.id, "join")}>
                            Join
                          </button>
                        )}
                        {t.status === "open" && t.isCreator && (
                          <button type="button" className="btn-start sm" onClick={() => handleTournamentAction(t.id, "start")}>
                            <Play size={13} weight="fill" /> Start
                          </button>
                        )}
                        {t.status === "active" && t.isCreator && (
                          <button type="button" className="btn-start sm" onClick={() => handleTournamentAction(t.id, "advance")}>
                            <FastForward size={14} weight="duotone" /> Advance Round
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "leaderboards" && (
            <div className="lb-wrap">
              <div className="lb-top-row">
                <div className="segmented segmented-3 lb-seg">
                  {["global", "league", "friends"].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      className={`seg-btn row ${scope === sc ? "active" : ""}`}
                      onClick={() => setScope(sc)}
                    >
                      {sc[0].toUpperCase() + sc.slice(1)}
                    </button>
                  ))}
                </div>

                {user && (
                  <form className="friend-form" onSubmit={handleAddFriend}>
                    <input
                      type="text"
                      required
                      placeholder="Add friend username"
                      value={friendName}
                      onChange={(e) => setFriendName(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                    <button type="submit" className="btn-ghost sm">
                      <UserPlus size={15} weight="duotone" /> Add
                    </button>
                  </form>
                )}
              </div>

              <div className="standings-card">
                <table className="standings-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Driver</th>
                      <th>Division</th>
                      <th>W / L</th>
                      <th className="align-right">LP</th>
                      <th className="align-right">Best WPM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: "center", color: "#64748b", padding: "18px" }}>
                          No racers in this ranking yet.
                        </td>
                      </tr>
                    ) : (
                      leaderboard.map((u) => (
                        <tr key={u.id} className={u.isMe ? "is-me" : ""}>
                          <td><span className={`pos-chip ${u.rank === 1 ? "pos-1" : u.isMe ? "pos-me" : "pos-default"}`}>#{u.rank}</span></td>
                          <td className="racer-name">
                            {u.username} {u.isPro && <span className="pro-badge">PRO</span>}
                          </td>
                          <td style={{ color: u.divisionColor }}>{u.divisionName}</td>
                          <td className="mono">{u.stats.wins} / {u.stats.losses}</td>
                          <td className="align-right mono">{u.leaguePoints}</td>
                          <td className="align-right mono">{Number(u.stats.bestWpm || 0).toFixed(1)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
