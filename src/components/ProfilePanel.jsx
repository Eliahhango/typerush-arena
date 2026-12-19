import { useEffect, useState } from "react";
import { X, Trophy, Lightning, Target, SignOut, UserCircle } from "@phosphor-icons/react";
import { api } from "../services/api";
import { CARS } from "../game/data";

export default function ProfilePanel({ user, onLogout, onClose }) {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    if (!user) return;
    api.getHistory()
      .then((res) => setHistory(res.history || []))
      .catch(() => {});
  }, [user]);

  if (!user) return null;
  const equippedCar = CARS.find((c) => c.id === user.equippedCar) || CARS[0];

  return (
    <div className="overlay" onClick={onClose}>
      <section className="glass-card panel-card" onClick={(e) => e.stopPropagation()} aria-label="Driver Profile">
        <header className="panel-head">
          <div className="panel-title">
            <div className="panel-icon sky">
              <UserCircle size={22} weight="duotone" />
            </div>
            <div>
              <h2>
                {user.username} {user.isPro && <span className="pro-badge">PRO</span>}
              </h2>
              <p>
                <span style={{ color: user.divisionColor, fontWeight: 700 }}>{user.divisionName} Division</span> ·{" "}
                {user.leaguePoints} LP · {user.email}
              </p>
            </div>
          </div>

          <div className="panel-head-actions">
            {equippedCar?.image && (
              <div className="profile-car-badge" title={`Equipped: ${equippedCar.name}`}>
                <img
                  src={equippedCar.image}
                  alt={equippedCar.name}
                  width={640}
                  height={360}
                  loading="lazy"
                  decoding="async"
                />
                <span>{equippedCar.name}</span>
              </div>
            )}
            <button type="button" className="btn-ghost sm" onClick={onLogout}>
              <SignOut size={15} weight="duotone" /> Sign Out
            </button>
            <button type="button" className="icon-close" onClick={onClose} aria-label="Close Profile">
              <X size={17} weight="bold" />
            </button>
          </div>
        </header>

        <div className="panel-body">
          <div className="res-telemetry-strip">
            <div className="res-tele-cell">
              <div className="res-tele-label"><Trophy size={15} weight="duotone" className="accent-amber" /><span>Record</span></div>
              <div className="res-tele-val">{user.stats.wins}W <span className="res-tele-slash">/ {user.stats.losses}L</span></div>
            </div>
            <div className="res-tele-cell">
              <div className="res-tele-label"><Lightning size={15} weight="duotone" className="accent-teal" /><span>Best WPM</span></div>
              <div className="res-tele-val">{Number(user.stats.bestWpm || 0).toFixed(1)}</div>
            </div>
            <div className="res-tele-cell">
              <div className="res-tele-label"><Lightning size={15} weight="duotone" className="accent-sky" /><span>Avg WPM</span></div>
              <div className="res-tele-val">{Number(user.stats.avgWpm || 0).toFixed(1)}</div>
            </div>
            <div className="res-tele-cell">
              <div className="res-tele-label"><Target size={15} weight="duotone" className="accent-violet" /><span>Avg Acc</span></div>
              <div className="res-tele-val">{Number(user.stats.avgAccuracy ?? 100).toFixed(1)}%</div>
            </div>
          </div>

          <h3 className="subhead">Recent Race History</h3>
          <div className="standings-card">
            <table className="standings-table">
              <thead>
                <tr>
                  <th>Pos</th>
                  <th>Mode</th>
                  <th>Car</th>
                  <th>Time</th>
                  <th className="align-right">WPM</th>
                  <th className="align-right">LP</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", color: "#64748b", padding: "16px" }}>
                      Complete a race to start building your career record!
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id}>
                      <td><span className={`pos-chip ${h.place === 1 ? "pos-1" : "pos-default"}`}>#{h.place}</span></td>
                      <td>{h.mode === "online" ? "Online" : "Solo"}</td>
                      <td className="racer-car">{h.carId}</td>
                      <td className="mono">{h.timeSec.toFixed(2)}s</td>
                      <td className="align-right mono">{h.wpm.toFixed(1)}</td>
                      <td className="align-right mono" style={{ color: h.leagueDelta >= 0 ? "#34d399" : "#fb7185" }}>
                        {h.leagueDelta >= 0 ? `+${h.leagueDelta}` : h.leagueDelta}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
