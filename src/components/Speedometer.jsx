import { useMemo } from "react";

export default function Speedometer({ wpm = 0, bestWpm = 0, maxWpm = 140 }) {
  const clamped = Math.max(0, Math.min(maxWpm, wpm));
  const frac = clamped / maxWpm;
  const startDeg = -125;
  const endDeg = 125;
  const needleDeg = startDeg + frac * (endDeg - startDeg);

  // Best WPM ghost marker position
  const hasBest = bestWpm > 5;
  const bestDeg = hasBest
    ? startDeg + (Math.min(maxWpm, bestWpm) / maxWpm) * (endDeg - startDeg)
    : startDeg;

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const sweepRatio = (endDeg - startDeg) / 360;
  const arcTotal = circumference * sweepRatio;
  const arcFill = arcTotal * frac;

  const ticks = useMemo(() => {
    const arr = [];
    const total = 28;
    for (let i = 0; i <= total; i++) {
      const f = i / total;
      const deg = startDeg + f * (endDeg - startDeg);
      const rad = ((deg - 90) * Math.PI) / 180;
      const major = i % 4 === 0;
      const rOut = 74;
      const rIn = major ? 62 : 68;
      arr.push({
        i,
        x1: 90 + Math.cos(rad) * rIn,
        y1: 90 + Math.sin(rad) * rIn,
        x2: 90 + Math.cos(rad) * rOut,
        y2: 90 + Math.sin(rad) * rOut,
        major,
        redline: f > 0.78
      });
    }
    return arr;
  }, []);

  const ringColor = frac > 0.78 ? "#f43f5e" : frac > 0.45 ? "#2dd4bf" : "#38bdf8";

  return (
    <div
      className="speedometer-wrap"
      aria-label={`Speedometer ${Math.round(wpm)} WPM`}
      title={hasBest ? `Best WPM marker: ${bestWpm.toFixed(1)}` : "Speedometer"}
    >
      <svg viewBox="0 0 180 180" className="speedometer-svg">
        <defs>
          <radialGradient id="dialBgNew" cx="50%" cy="42%" r="58%">
            <stop offset="0%" stopColor="#131c2b" />
            <stop offset="78%" stopColor="#0b111b" />
            <stop offset="100%" stopColor="#070b12" />
          </radialGradient>
        </defs>
        <circle cx="90" cy="90" r="85" fill="#090d14" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />
        <circle cx="90" cy="90" r="78" fill="url(#dialBgNew)" />

        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${arcTotal} ${circumference}`}
          transform="rotate(145 90 90)"
        />
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${arcFill} ${circumference}`}
          transform="rotate(145 90 90)"
          style={{ transition: "stroke-dasharray 0.08s linear, stroke 0.2s ease" }}
        />

        {ticks.map((t) => (
          <line
            key={t.i}
            x1={t.x1.toFixed(1)}
            y1={t.y1.toFixed(1)}
            x2={t.x2.toFixed(1)}
            y2={t.y2.toFixed(1)}
            stroke={t.redline ? "#fb7185" : t.major ? "#e2e8f0" : "rgba(148,163,184,0.38)"}
            strokeWidth={t.major ? 2.4 : 1.3}
            strokeLinecap="round"
          />
        ))}

        {/* Best WPM ghost marker */}
        {hasBest && (
          <g transform={`rotate(${bestDeg.toFixed(1)} 90 90)`}>
            <polygon points="86,16 94,16 90,26" fill="#fbbf24" />
          </g>
        )}

        {/* Needle */}
        <g transform={`rotate(${needleDeg.toFixed(1)} 90 90)`}>
          <polygon points="87.5,95 92.5,95 90,28" fill="#f43f5e" />
          <circle cx="90" cy="90" r="8" fill="#e2e8f0" />
          <circle cx="90" cy="90" r="4" fill="#0d131d" />
        </g>
      </svg>

      <div className="speedo-readout">
        <span className="speedo-num">{Math.round(wpm)}</span>
        <span className="speedo-lbl">WPM</span>
      </div>
    </div>
  );
}
