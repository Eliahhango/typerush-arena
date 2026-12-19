import { useState } from "react";
import { Copy, Check, Crown, UserMinus, Play, Users, SignOut, Robot, X } from "@phosphor-icons/react";
import { CARS } from "../game/data";
import CarPreview from "./CarPreview";

export default function MultiplayerLobby({
  room,
  myClientId,
  notice,
  onStartRace,
  onKickPlayer,
  onToggleBots,
  onLeaveLobby
}) {
  const [copied, setCopied] = useState(false);

  if (!room) return null;
  const isHost = room.hostId === myClientId;
  const humans = (room.racers || []).filter((r) => !r.isBot);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="overlay">
      <section className="glass-card mp-lobby-card" aria-label="Multiplayer Race Lobby">
        <div className="lobby-sheen" aria-hidden="true" />

        <div className="mp-lobby-inner">
          <header className="mp-lobby-head">
            <div>
              <div className="mp-code-row">
                <h2>Race Lobby</h2>
                <button
                  type="button"
                  className="invite-code-pill"
                  onClick={copyCode}
                  title="Click to copy invitation code"
                >
                  <span>CODE:</span>
                  <strong>{room.code}</strong>
                  {copied ? <Check size={14} weight="bold" /> : <Copy size={14} weight="duotone" />}
                </button>
              </div>
              <p>
                Host: <strong>{room.hostName}</strong> · {humans.length} / 5 racers joined ·{" "}
                {room.phase === "waiting" ? "Waiting for host to launch" : "Race starting…"}
              </p>
            </div>

            <button type="button" className="icon-close" onClick={onLeaveLobby} title="Leave Lobby">
              <X size={17} weight="bold" />
            </button>
          </header>

          {notice && <div className="mp-notice">{notice}</div>}

          <div className="mp-participants">
            {humans.map((p) => {
              const car = CARS.find((c) => c.id === p.carId) || CARS[0];
              const isMe = p.id === myClientId;
              return (
                <div key={p.id} className={`mp-player-row ${isMe ? "is-me" : ""}`}>
                  <div className="mp-player-left">
                    <div className="mp-car-thumb">
                      <CarPreview car={car} width={58} height={24} />
                    </div>
                    <div>
                      <div className="mp-name-line">
                        <strong>{p.name}</strong>
                        {isMe && <span className="mp-tag me">YOU</span>}
                        {p.isHost && (
                          <span className="mp-tag host">
                            <Crown size={12} weight="fill" /> HOST
                          </span>
                        )}
                        {p.isPro && <span className="pro-badge">PRO</span>}
                      </div>
                      <small>
                        {p.division} Division · {car.name}
                      </small>
                    </div>
                  </div>

                  {isHost && !isMe && room.phase === "waiting" && (
                    <button
                      type="button"
                      className="mp-kick-btn"
                      onClick={() => onKickPlayer(p.id)}
                      title={`Remove ${p.name} from lobby`}
                    >
                      <UserMinus size={14} weight="duotone" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              );
            })}

            {Array.from({ length: Math.max(0, 5 - humans.length) }).map((_, i) => (
              <div key={`slot-${i}`} className="mp-player-row is-empty">
                <div className="mp-player-left">
                  <Users size={16} weight="duotone" className="muted" />
                  <span>
                    {room.fillWithBots ? "AI Bot will fill this slot on launch" : "Open slot — share code to invite"}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mp-controls">
            {isHost ? (
              <>
                <label className="mp-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(room.fillWithBots)}
                    onChange={(e) => onToggleBots(e.target.checked)}
                    disabled={room.phase !== "waiting"}
                  />
                  <Robot size={16} weight="duotone" />
                  <span>Fill empty slots with AI bots</span>
                </label>

                <div className="mp-actions">
                  <button type="button" className="btn-ghost" onClick={onLeaveLobby}>
                    <SignOut size={16} weight="duotone" />
                    <span>Leave</span>
                  </button>
                  <button
                    type="button"
                    className="btn-start"
                    disabled={room.phase !== "waiting"}
                    onClick={onStartRace}
                  >
                    <Play size={16} weight="fill" />
                    <span>START RACE ({humans.length})</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="mp-wait-bar">
                <span>Waiting for <strong>{room.hostName}</strong> (host) to start the race…</span>
                <button type="button" className="btn-ghost sm" onClick={onLeaveLobby}>
                  <SignOut size={15} weight="duotone" />
                  <span>Leave</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
