import { useState } from "react";
import { X, Check, LockSimple, Money, Garage, Trophy } from "@phosphor-icons/react";
import { CARS } from "../game/data";
import { ACHIEVEMENTS } from "../game/achievements";
import CarPreview from "./CarPreview";

export default function GarageModal({ save, onBuy, onEquip, onClose }) {
  const [failedImgs, setFailedImgs] = useState({});
  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="glass-card garage-card"
        aria-label="Showroom Garage"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="garage-sheen" aria-hidden="true" />

        <div className="garage-inner">
          {/* Header */}
          <header className="garage-head">
            <div className="garage-title">
              <div className="garage-icon">
                <Garage size={22} weight="duotone" />
              </div>
              <div>
                <h2>
                  Showroom Garage {save.isPro && <span className="pro-badge">PRO</span>}
                </h2>
                <p>
                  {save.isPro
                    ? "Pro Membership active — all vehicles & perks unlocked!"
                    : "Spend race earnings to unlock & equip faster-looking rides"}
                </p>
              </div>
            </div>

            <div className="garage-head-right">
              <div className="bank-pill">
                <Money size={16} weight="duotone" />
                <span>${save.cash.toLocaleString()}</span>
              </div>
              <button
                type="button"
                className="icon-close"
                onClick={onClose}
                aria-label="Close Showroom Garage"
              >
                <X size={17} weight="bold" />
              </button>
            </div>
          </header>

          {/* 3x2 Vehicle Grid */}
          <div className="garage-grid">
            {CARS.map((car) => {
              const owned = save.isPro || save.ownedCars.includes(car.id);
              const equipped = save.equippedCar === car.id;
              const canAfford = save.cash >= car.price;
              const tierClass = `tier-${car.tier.toLowerCase()}`;

              return (
                <article
                  key={car.id}
                  className={`car-card ${equipped ? "equipped" : ""}`}
                >
                  <div>
                    <div className="car-stage">
                      {car.image && !failedImgs[car.id] ? (
                        <>
                          <img
                            src={car.image}
                            alt={`${car.name} — ${car.tier} tier racing vehicle`}
                            width={640}
                            height={360}
                            loading="lazy"
                            decoding="async"
                            className="car-stage-photo"
                            onError={() => setFailedImgs((prev) => ({ ...prev, [car.id]: true }))}
                          />
                          <div className="car-stage-vignette" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          <div className="car-glow" style={{ background: car.body }} />
                          <CarPreview car={car} width={132} height={54} />
                        </>
                      )}
                    </div>

                    <div className="car-name-row">
                      <h3>{car.name}</h3>
                      <span className={`tier-badge ${tierClass}`}>{car.tier}</span>
                    </div>

                    <p className="car-desc">{car.desc}</p>

                    <div className="car-stats">
                      <div className="car-stat-row">
                        <span>Power</span>
                        <span className="car-stat-bar">
                          <span
                            className="car-stat-fill power"
                            style={{ width: `${Math.round(((car.power - 0.9) / 0.6) * 100)}%` }}
                          />
                        </span>
                        <strong>{Math.round(car.power * 100)}%</strong>
                      </div>
                      <div className="car-stat-row">
                        <span>Nitro</span>
                        <span className="car-stat-bar">
                          <span
                            className="car-stat-fill nitro"
                            style={{ width: `${Math.round(((20 - car.nitroKeys) / 12) * 100)}%` }}
                          />
                        </span>
                        <strong>{car.nitroKeys} keys</strong>
                      </div>
                    </div>
                  </div>

                  {equipped ? (
                    <button type="button" className="car-btn is-equipped" disabled>
                      <Check size={15} weight="bold" />
                      <span>Equipped</span>
                    </button>
                  ) : owned ? (
                    <button
                      type="button"
                      className="car-btn is-equip"
                      onClick={() => onEquip(car.id)}
                    >
                      <span>Equip Ride</span>
                    </button>
                  ) : canAfford ? (
                    <button
                      type="button"
                      className="car-btn is-buy"
                      onClick={() => onBuy(car)}
                    >
                      <Money size={16} weight="duotone" />
                      <span>Buy ${car.price.toLocaleString()}</span>
                    </button>
                  ) : (
                    <button type="button" className="car-btn is-locked" disabled>
                      <LockSimple size={14} weight="duotone" />
                      <span>${car.price.toLocaleString()}</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Achievements Trophy Strip */}
          <div className="garage-trophies">
            <div className="garage-trophies-head">
              <Trophy size={14} weight="duotone" className="accent-amber" />
              <span>
                Achievements ({(save.achievements || []).length} / {ACHIEVEMENTS.length})
              </span>
            </div>
            <div className="garage-trophies-list">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = (save.achievements || []).includes(ach.id);
                return (
                  <span
                    key={ach.id}
                    className={`trophy-chip ${unlocked ? "is-unlocked" : ""}`}
                  >
                    {unlocked ? <Check size={11} weight="bold" /> : <LockSimple size={11} weight="duotone" />}
                    {ach.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
