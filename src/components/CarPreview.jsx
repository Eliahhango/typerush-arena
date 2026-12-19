export default function CarPreview({ car, width = 128, height = 54 }) {
  const rimStroke = car.style === "hyper" ? "#38bdf8" : "#334155";
  const rimFill =
    car.id === "violet_drift"
      ? "#e9d5ff"
      : car.id === "emerald_viper"
        ? "#a7f3d0"
        : car.id === "sunset_fury"
          ? "#fed7aa"
          : "#cbd5e1";

  const showWing = car.style === "sport" || car.style === "super" || car.style === "hyper";

  return (
    <svg viewBox="0 0 64 26" width={width} height={height} fill="none" aria-hidden="true">
      <ellipse cx="32" cy="23.5" rx="25" ry="2" fill="rgba(0,0,0,0.55)" />

      {showWing && (
        <>
          <path d="M5 10.5H12.5L11 12.4H6.5L5 10.5Z" fill={car.accent} />
          <rect x="8.5" y="12" width="1.7" height="2.4" fill={car.bodyDark || "#334155"} />
        </>
      )}

      {/* Body silhouette per chassis style */}
      <path
        d={
          car.style === "muscle"
            ? "M5.5 16C5.5 14 7 12.5 9.5 12L17 11.5L23.5 5.2C25 4.2 27 4 30 4H41C43.5 4 45.5 5 47.5 7.5L51.5 11.5L58 12.5C59.4 12.8 60.5 14 60.5 15.8V18C60.5 19.1 59.6 20 58.5 20H7.5C6.4 20 5.5 19.1 5.5 18V16Z"
            : car.style === "super" || car.style === "hyper"
              ? "M6.5 16.2C6.5 14.5 8 13.4 10.5 12.8L20 11L28.5 5.4C30 4.6 32 4.3 34.5 4.3H42.5C45.2 4.3 47.6 5.4 50 7.6L55 12L59.2 13.5C60.2 13.9 60.8 15 60.8 16.4V18.2C60.8 19.2 60 20 59 20H8.3C7.3 20 6.5 19.2 6.5 18.2V16.2Z"
              : "M6 16.5C6 14.5 7.5 13 10 12.5L18.5 11L25.5 5.5C27 4.4 29 4 31.5 4H41.5C44.5 4 47 5.2 49 7.5L53 11.5L57.5 12.8C59.2 13.3 60 14.6 60 16.2V18C60 19.1 59.1 20 58 20H8C6.9 20 6 19.1 6 18V16.5Z"
        }
        fill={car.body}
      />

      {/* Lower skirt */}
      <path
        d="M7 17.6H59.2V18.6C59.2 19.3 58.6 20 57.8 20H8.5C7.7 20 7 19.3 7 18.6V17.6Z"
        fill={car.style === "hyper" ? "#1e293b" : car.bodyDark || "#1e293b"}
      />

      {/* Side intake on exotic supercars */}
      {car.style === "super" && <path d="M26 14.2H33L31.5 16.8H25L26 14.2Z" fill="#0f172a" />}

      {/* Hypercar cyan aero strip */}
      {car.style === "hyper" && <path d="M22 17H42L41 18H21L22 17Z" fill={car.accent} />}

      {/* Cabin glass */}
      <path
        d={
          car.style === "super" || car.style === "hyper"
            ? "M22.5 10.8L29.5 6.1C30.4 5.6 31.6 5.4 33 5.4H41.5C43.4 5.4 45 6.2 46.5 7.6L50.2 10.8H22.5Z"
            : "M21 11L26.5 6.4C27.4 5.7 28.6 5.4 30 5.4H40.5C42.5 5.4 44.3 6.2 45.8 7.8L49.2 11H21Z"
        }
        fill={car.window}
      />
      {car.style !== "super" && car.style !== "hyper" && (
        <rect x="34" y="5.4" width="2" height="5.6" fill={car.body} />
      )}

      {/* Headlight & taillight */}
      <path
        d="M56.5 13.5L59.5 14.2C59.8 14.3 60 14.6 60 15V15.8H57C56.4 15.8 56 15.3 56 14.7V14C56 13.7 56.2 13.4 56.5 13.5Z"
        fill={car.style === "muscle" || car.style === "hyper" ? "#bae6fd" : "#fef08a"}
      />
      <rect x="6" y="13.8" width="2.5" height="2" rx="0.5" fill="#fca5a5" />

      {/* Wheels */}
      <circle cx="17.5" cy="19.5" r="4.1" fill="#0b0f17" stroke={rimStroke} strokeWidth="0.95" />
      <circle cx="17.5" cy="19.5" r="1.8" fill={rimFill} />
      <circle cx="47.5" cy="19.5" r="4.1" fill="#0b0f17" stroke={rimStroke} strokeWidth="0.95" />
      <circle cx="47.5" cy="19.5" r="1.8" fill={rimFill} />
    </svg>
  );
}
