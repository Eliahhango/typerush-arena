import { useEffect, useRef } from "react";
import { Warning, Fire, ShieldWarning, Lightning } from "@phosphor-icons/react";
import Speedometer from "./Speedometer";

export default function TypingConsole({
  phase,
  passage,
  typedIndex,
  hasError,
  wpm,
  bestWpm = 0,
  countdownState,
  streak,
  mistakes,
  nitroCharge = 0,
  nitroActive = false,
  onTriggerNitro,
  onFocusTicker
}) {
  const tickerBoxRef = useRef(null);
  const trackRef = useRef(null);

  useEffect(() => {
    const box = tickerBoxRef.current;
    const track = trackRef.current;
    if (!box || !track) return;
    const cursorEl = track.children[typedIndex];
    if (!cursorEl) {
      track.style.transform = "translateX(0px)";
      return;
    }
    const targetLeft = box.clientWidth * 0.25;
    const shift = Math.max(0, cursorEl.offsetLeft - targetLeft);
    track.style.transform = `translateX(${-shift}px)`;
  }, [typedIndex, passage, phase]);

  const nitroPct = Math.round(Math.max(0, Math.min(1, nitroCharge)) * 100);
  const nitroReady = nitroPct >= 100 && !nitroActive && phase === "racing";
  const mult = streak >= 50 ? "3.0x" : streak >= 30 ? "2.0x" : streak >= 15 ? "1.5x" : null;

  return (
    <section className="console-bottom" aria-label="Typing console">
      <Speedometer wpm={wpm} bestWpm={bestWpm} />

      <div className="ticker-area">
        {/* Countdown Traffic Signal */}
        {countdownState && (
          <div className={`signal-pill signal-${countdownState.mode}`} aria-live="polite">
            <span className="signal-dots">
              <i className="dot red" />
              <i className="dot amber" />
              <i className="dot green" />
            </span>
            <strong>{countdownState.text}</strong>
          </div>
        )}

        {/* Backspace Error Lock Alert */}
        {hasError && (
          <div className="error-toast" role="alert">
            <Warning size={16} weight="duotone" />
            <span>First hit the Backspace key!</span>
          </div>
        )}

        <div
          ref={tickerBoxRef}
          className={`ticker-box ${phase === "racing" ? "is-live" : ""} ${
            hasError ? "has-error" : ""
          } ${nitroActive ? "is-nitro" : ""}`}
          tabIndex={0}
          onClick={onFocusTicker}
          title="Click here and type"
        >
          <div className="ticker-fade-left" />
          <div ref={trackRef} className="ticker-track">
            {Array.from(passage).map((ch, idx) => {
              let cls = "char upcoming";
              if (idx < typedIndex) cls = "char typed";
              else if (idx === typedIndex) cls = hasError ? "char error" : "char current";
              return (
                <span key={idx} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>
          <div className="ticker-fade-right" />
        </div>

        {/* Live Nitro / Status Footer */}
        <div className="ticker-footer">
          <button
            type="button"
            className={`nitro-bar-btn ${nitroReady ? "is-ready" : ""} ${nitroActive ? "is-active" : ""}`}
            onClick={onTriggerNitro}
            disabled={!nitroReady}
            title={nitroReady ? "Press Tab or click to trigger Nitro Boost!" : "Build a streak to charge Nitro"}
          >
            <Lightning size={13} weight={nitroReady || nitroActive ? "fill" : "duotone"} />
            <span className="nitro-label">
              {nitroActive ? "NITRO ACTIVE!" : nitroReady ? "NITRO READY (TAB)" : "NITRO"}
            </span>
            <span className="nitro-track">
              <span
                className="nitro-fill"
                style={{ width: `${nitroActive ? 100 : nitroPct}%` }}
              />
            </span>
          </button>

          <div className="live-chips">
            {mult && <span className="chip chip-mult">{mult}</span>}
            <span className={`chip ${streak >= 14 ? "chip-hot" : ""}`}>
              <Fire size={14} weight="duotone" /> Streak: <strong>{streak}</strong>
            </span>
            <span className={`chip ${mistakes > 0 ? "chip-warn" : ""}`}>
              <ShieldWarning size={14} weight="duotone" /> Mistakes: <strong>{mistakes}</strong>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
