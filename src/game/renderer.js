// High-DPI Canvas 2D parallax renderer with realistic lighting, reflections, particles, and suspension physics
import { THEMES } from "./data";

export class RaceRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 960;
    this.height = 420;
    this.dpr = 1;
    this.wheelAngle = 0;
    this.time = 0;

    this.rainDrops = [];
    this.rainSplashes = [];
    this.sprayParticles = [];
    this.confetti = [];
    this.cityBlocks = [];
    this.asphaltPattern = null;
    this.lastPhase = "lobby";

    // Lightning state
    this.lightningFlash = 0;
    this.lightningBolt = null;
    this.nextLightningIn = 7 + Math.random() * 8;
    this.finishFlash = 0;

    this.initRain();
    this.initCity();
    this.initAsphaltPattern();
    this.resize();
  }

  initRain() {
    this.rainDrops = Array.from({ length: 160 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 22,
      speed: 0.8 + Math.random() * 0.6,
      alpha: 0.14 + Math.random() * 0.28
    }));
    this.rainSplashes = [];
  }

  initCity() {
    this.cityBlocks = [];
    for (let i = 0; i < 28; i++) {
      const w = 28 + ((i * 37) % 36);
      const h = 24 + ((i * 53) % 62);
      const litSeed = (i * 19) % 7;
      this.cityBlocks.push({ w, h, litSeed });
    }
  }

  initAsphaltPattern() {
    if (typeof document === "undefined") return;
    const tile = document.createElement("canvas");
    tile.width = 96;
    tile.height = 96;
    const tctx = tile.getContext("2d");
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 96;
      const y = Math.random() * 96;
      const bright = Math.random() > 0.5;
      tctx.fillStyle = bright
        ? `rgba(255,255,255,${0.018 + Math.random() * 0.032})`
        : `rgba(0,0,0,${0.06 + Math.random() * 0.08})`;
      tctx.fillRect(x, y, 2, 1.5);
    }
    this.asphaltPattern = this.ctx.createPattern(tile, "repeat");
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, rect.width || window.innerWidth);
    this.height = Math.max(220, rect.height || 400);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  spawnConfetti(centerX, centerY) {
    const colors = ["#34d399", "#38bdf8", "#fbbf24", "#f43f5e", "#a855f7", "#ffffff"];
    this.confetti = Array.from({ length: 65 }, () => ({
      x: centerX + (Math.random() - 0.5) * 160,
      y: centerY + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 260,
      vy: -140 - Math.random() * 200,
      size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 10,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1
    }));
  }

  drawScene(state, dt) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const theme = THEMES[state.theme] || THEMES.rainy;
    this.time += dt;

    const skyH = h * 0.37;
    const roadTop = skyH;
    const roadH = h - roadTop;
    const laneCount = 5;
    const laneH = roadH / laneCount;

    const totalTrackPx = Math.max(3000, state.passageLength * 20);
    const carWidth = Math.max(76, Math.min(124, w * 0.11));
    const carHeight = carWidth * 0.39;

    // Smooth camera anchor (matches reference video):
    // Cars start cleanly behind the checkered start line (~58% width),
    // then the camera smoothly glides so the active pack rides near center screen.
    const player = state.racers.find((r) => r.isPlayer) || state.racers[3];
    const startLineAnchorX = w * 0.62;
    const cruiseAnchorX = w * 0.5;
    const pProg = player ? player.visualProgress : 0;
    const blend = Math.min(1, pProg * 14);
    const playerAnchorX = startLineAnchorX - carWidth * 0.62 + (cruiseAnchorX - (startLineAnchorX - carWidth * 0.62)) * blend;
    const cameraX = pProg * totalTrackPx;

    // Trigger finish confetti + crisp camera flash once when transitioning to finished
    if (state.phase === "finished" && this.lastPhase !== "finished") {
      this.spawnConfetti(playerAnchorX, roadTop + roadH * 0.38);
      this.finishFlash = 0.85;
    }
    this.lastPhase = state.phase;

    // Smooth wheel rotation tied directly to real velocity (no jitter)
    const activeVel = Math.max(0, state.displayWpm);
    if (state.phase === "racing" || state.phase === "finished") {
      this.wheelAngle += (activeVel * 0.115) * dt;
    }

    ctx.save();

    // 1. Sky gradient + moon/horizon glow
    const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.62, theme.skyMid);
    skyGrad.addColorStop(1, theme.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, skyH);

    const glow = ctx.createRadialGradient(
      w * 0.72,
      skyH * 0.85,
      10,
      w * 0.72,
      skyH * 0.85,
      w * 0.44
    );
    glow.addColorStop(0, theme.horizonGlow);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, skyH);

    this.drawClouds(ctx, w, skyH, cameraX * 0.035);

    // Theme-specific sky centerpiece
    if (state.theme === "sunset") {
      this.drawSunsetSun(ctx, w * 0.72, skyH * 0.62, Math.min(skyH * 0.36, 52));
    }

    // Distant lightning on Rainy Night
    if (theme.rain && state.theme === "rainy") {
      this.updateAndDrawLightning(ctx, w, skyH, dt, state.onThunder);
    }

    // 2. Parallax mountains & city skyline
    this.drawMountains(ctx, w, skyH, cameraX * 0.1, theme.mountainFar, 0.48, 0.46);
    this.drawCitySkyline(ctx, w, skyH, cameraX * 0.18, theme);
    this.drawMountains(ctx, w, skyH, cameraX * 0.28, theme.mountainNear, 0.28, 0.68);

    // 3. Trees along bridge
    this.drawTrees(ctx, w, skyH, cameraX * 0.45, theme);

    // 4. Guardrail + street lamps (collect lamp positions for wet reflections)
    const lampPositions = this.drawGuardrailAndLamps(ctx, w, roadTop, cameraX * 0.88, theme);

    // 5. Road surface + asphalt grain texture
    const roadGrad = ctx.createLinearGradient(0, roadTop, 0, h);
    roadGrad.addColorStop(0, theme.roadTop);
    roadGrad.addColorStop(1, theme.roadBot);
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, roadTop, w, roadH);

    if (this.asphaltPattern) {
      ctx.save();
      ctx.translate(-(cameraX % 96), 0);
      ctx.fillStyle = this.asphaltPattern;
      ctx.fillRect(0, roadTop, w + 96, roadH);
      ctx.restore();
    }

    // Wet lamp reflection pools on road
    if (theme.wetReflect) {
      this.drawLampReflections(ctx, lampPositions, roadTop, roadH, theme);
    }

    // Curb lines
    ctx.fillStyle = "#171d24";
    ctx.fillRect(0, roadTop, w, 5);
    ctx.fillStyle = "rgba(226,232,240,0.68)";
    ctx.fillRect(0, roadTop + 5, w, 2);
    ctx.fillStyle = "#10151b";
    ctx.fillRect(0, h - 6, w, 6);

    // Dashed lane dividers
    ctx.fillStyle = theme.laneDash;
    const dashLen = 48;
    const dashGap = 44;
    const period = dashLen + dashGap;
    const dashOffset = -(cameraX % period);
    for (let i = 1; i < laneCount; i++) {
      const y = roadTop + i * laneH - 1.5;
      for (let x = dashOffset - period; x < w + period; x += period) {
        ctx.fillRect(x, y, dashLen, 3);
      }
    }

    // 6. Track distance markers (25%, 50%, 75%)
    [0.25, 0.5, 0.75].forEach((frac) => {
      const markerX = playerAnchorX + (totalTrackPx * frac - cameraX);
      if (markerX > -80 && markerX < w + 80) {
        this.drawDistanceMarker(ctx, markerX, roadTop, roadH, `${Math.round(frac * 100)}%`);
      }
    });

    // Start & Finish Checkered Lines (cars line up cleanly behind start line!)
    const startLineOffset = carWidth * 0.62;
    const startX = playerAnchorX + startLineOffset - cameraX;
    if (startX > -100 && startX < w + 100) {
      this.drawCheckeredLine(ctx, startX, roadTop + 6, roadH - 12, 34);
      this.drawGantryPost(ctx, startX, roadTop, "START", "#38bdf8");
    }
    const finishX = playerAnchorX + startLineOffset + (totalTrackPx - cameraX);
    if (finishX > -120 && finishX < w + 160) {
      this.drawCheckeredLine(ctx, finishX, roadTop + 6, roadH - 12, 42);
      this.drawGantryPost(ctx, finishX, roadTop, "FINISH", "#34d399");
    }

    // 7. Raindrop splash ripples on wet asphalt
    if (theme.rain) {
      this.updateAndDrawSplashes(ctx, w, roadTop, roadH, dt);
    }

    // 8. Spray / brake smoke particles behind cars
    this.updateAndDrawSpray(ctx, dt, cameraX, playerAnchorX);

    // 9. Cars + badges (smooth natural tarmac glide, zero jumping or overlap)
    state.racers.forEach((racer, idx) => {
      const laneIdx = Number.isInteger(racer.lane) ? racer.lane : idx;
      const laneCenterY = roadTop + (laneIdx + 0.54) * laneH;
      const worldX = racer.visualProgress * totalTrackPx;
      const screenX = playerAnchorX + (worldX - cameraX);

      const racerWpm = racer.isPlayer ? state.displayWpm : racer.currentWpm || 0;
      const speedFactor = Math.min(1.4, racerWpm / 110);

      // Subtle planted tarmac suspension + natural weight-transfer pitch only
      const prevWpm = racer._prevWpm ?? racerWpm;
      const accel = (racerWpm - prevWpm) / Math.max(0.016, dt);
      racer._prevWpm = racerWpm;

      const isMoving = state.phase === "racing" && racerWpm > 8;
      const bounce = isMoving ? Math.sin(this.time * 12 + idx * 1.9) * 0.45 : 0;
      const targetPitch = racer.braking
        ? 0.036 // subtle nose dive on brake
        : Math.max(-0.026, Math.min(0.02, -accel * 0.00055));
      racer.pitch = (racer.pitch || 0) + (targetPitch - (racer.pitch || 0)) * Math.min(1, dt * 7);

      // Emit water spray or brake smoke particles
      if (state.phase === "racing" && (racer.braking || (theme.rain && speedFactor > 0.2))) {
        const emitProb = racer.braking ? 0.85 : 0.45 * speedFactor;
        if (Math.random() < emitProb) {
          this.sprayParticles.push({
            worldX: worldX - carWidth * 0.34,
            y: laneCenterY + carHeight * 0.36 + (Math.random() - 0.5) * 4,
            vx: -35 - Math.random() * 55,
            vy: -12 - Math.random() * 24,
            r: racer.braking ? 4 + Math.random() * 5 : 2.5 + Math.random() * 4,
            alpha: racer.braking ? 0.48 : 0.28,
            life: 1,
            smoke: racer.braking
          });
        }
      }

      // Draw translucent Personal Best Ghost Pacer in player's lane
      if (racer.isPlayer && state.phase === "racing" && state.ghostProgress > 0.01) {
        const ghostWorldX = state.ghostProgress * totalTrackPx;
        const ghostScreenX = playerAnchorX + (ghostWorldX - cameraX);
        if (ghostScreenX > -120 && ghostScreenX < w + 120) {
          ctx.save();
          ctx.globalAlpha = 0.28;
          this.drawCar(ctx, {
            x: ghostScreenX,
            y: laneCenterY,
            w: carWidth,
            h: carHeight,
            car: {
              ...racer.car,
              body: "#38bdf8",
              bodyDark: "#0284c7",
              accent: "#bae6fd",
              window: "#082f49"
            },
            wheelAngle: this.wheelAngle,
            pitch: 0,
            braking: false,
            headlight: false,
            highlightGlow: false,
            exhaustFlame: false,
            nitroActive: false
          });
          ctx.globalAlpha = 0.72;
          ctx.font = "800 10px 'JetBrains Mono', monospace";
          ctx.fillStyle = "#7dd3fc";
          ctx.textAlign = "center";
          ctx.fillText("BEST", ghostScreenX, laneCenterY - carHeight * 0.78);
          ctx.restore();
        }
      }

      // Wet reflections under cars
      if (theme.wetReflect) {
        this.drawCarReflection(ctx, screenX, laneCenterY, carWidth, carHeight, racer, theme);
      }

      // Speed lines
      if (state.phase === "racing" && speedFactor > 0.3 && !racer.braking) {
        this.drawSpeedLines(ctx, screenX - carWidth * 0.58, laneCenterY, carHeight, speedFactor);
      }

      const showExhaustFlame =
        state.phase === "racing" &&
        !racer.braking &&
        ((racer.isPlayer && (state.displayWpm >= 62 || state.streak >= 14)) ||
          (!racer.isPlayer && speedFactor > 0.85));

      this.drawCar(ctx, {
        x: screenX,
        y: laneCenterY + bounce,
        w: carWidth,
        h: carHeight,
        car: racer.isPro ? { ...racer.car, isPro: true } : racer.car,
        wheelAngle: this.wheelAngle * (0.75 + speedFactor * 0.6),
        pitch: racer.pitch,
        braking: Boolean(racer.braking),
        headlight: theme.rain || state.theme === "neon",
        highlightGlow: (racer.isPlayer || racer.isPro) && state.phase === "racing",
        exhaustFlame: showExhaustFlame,
        nitroActive: racer.isPlayer && state.nitroActive
      });

      this.drawRacerBadge(
        ctx,
        screenX - carWidth * 0.58,
        laneCenterY - carHeight * 0.04,
        racer,
        state.phase
      );

      // Off-screen directional indicator so friends/rivals are always trackable in their lane
      if (!racer.isPlayer && (screenX < -carWidth * 0.55 || screenX > w + carWidth * 0.55)) {
        const isAhead = screenX > w + carWidth * 0.55;
        const deltaMeters = Math.max(1, Math.round(Math.abs((racer.visualProgress - pProg) * 240)));
        const cleanName = String(racer.name || "Rival").replace(" (LIVE)", "").slice(0, 14);
        const label = isAhead ? `${cleanName} +${deltaMeters}m →` : `← ${cleanName} -${deltaMeters}m`;

        ctx.save();
        ctx.font = "700 11px 'JetBrains Mono', monospace";
        const textW = ctx.measureText(label).width;
        const pillW = textW + 18;
        const pillH = 24;
        const pillX = isAhead ? w - pillW - 12 : 12;
        const pillY = laneCenterY - pillH / 2;

        ctx.fillStyle = "rgba(9, 13, 20, 0.88)";
        ctx.strokeStyle = racer.isBot ? "rgba(148, 163, 184, 0.45)" : "rgba(45, 212, 191, 0.72)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = racer.isBot ? "#cbd5e1" : "#5eead4";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(label, pillX + 9, laneCenterY + 0.5);
        ctx.restore();
      }
    });

    // 10. Rain streaks foreground
    if (theme.rain) {
      this.drawRain(ctx, w, h, dt);
    }

    // 10b. Floating canvas callouts (STREAK!, NITRO READY!, etc.)
    if (state.callouts && state.callouts.length) {
      this.drawSceneCallouts(ctx, state.callouts, dt, playerAnchorX, roadTop + 3.56 * laneH);
    }

    // 11. Finish confetti
    this.updateAndDrawConfetti(ctx, dt);

    // Subtle lightning sky flash overlay
    if (this.lightningFlash > 0.01) {
      ctx.fillStyle = `rgba(210, 235, 255, ${this.lightningFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Crisp finish-line camera flash
    if (this.finishFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.finishFlash * 0.38})`;
      ctx.fillRect(0, 0, w, h);
      this.finishFlash = Math.max(0, this.finishFlash - dt * 2.4);
    }

    ctx.restore();
  }

  drawSunsetSun(ctx, cx, cy, r) {
    ctx.save();
    const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    grad.addColorStop(0, "#fef08a");
    grad.addColorStop(0.55, "#fb923c");
    grad.addColorStop(1, "#e11d48");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle atmospheric horizon bands
    ctx.fillStyle = "rgba(124, 48, 84, 0.35)";
    for (let i = 0; i < 4; i++) {
      const by = cy + r * (0.18 + i * 0.2);
      ctx.fillRect(cx - r, by, r * 2, 2 + i * 1.1);
    }
    ctx.restore();
  }

  drawClouds(ctx, w, skyH, scroll) {
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    const span = 380;
    const offset = -(scroll % span);
    for (let x = offset - span; x < w + span; x += span) {
      ctx.beginPath();
      ctx.ellipse(x + 95, skyH * 0.26, 76, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 150, skyH * 0.2, 52, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMountains(ctx, w, skyH, scroll, color, ampRatio, baseRatio) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, skyH);
    const step = 92;
    const offset = -(scroll % step);
    for (let x = offset - step; x <= w + step * 2; x += step) {
      const idx = Math.round((x + scroll) / step);
      const pseudo = Math.sin(idx * 1.7) * 0.5 + Math.cos(idx * 0.9) * 0.5;
      const peakY = skyH * baseRatio - Math.abs(pseudo) * skyH * ampRatio;
      ctx.lineTo(x, peakY);
    }
    ctx.lineTo(w, skyH);
    ctx.closePath();
    ctx.fill();
  }

  drawCitySkyline(ctx, w, skyH, scroll, theme) {
    const cycleW = this.cityBlocks.reduce((acc, b) => acc + b.w + 6, 0);
    const startOffset = -(scroll % cycleW);
    for (let base = startOffset - cycleW; base < w + cycleW; base += cycleW) {
      let cx = base;
      for (const b of this.cityBlocks) {
        const y = skyH - b.h;
        if (cx + b.w >= -10 && cx <= w + 10) {
          ctx.fillStyle = theme.cityColor;
          ctx.fillRect(cx, y, b.w, b.h);

          // Pulsing rooftop aviation beacon on taller skyscrapers
          if (b.h > 62) {
            const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 2.2 + b.litSeed));
            ctx.fillStyle = b.litSeed % 2 === 0
              ? `rgba(244, 63, 94, ${pulse * 0.85})`
              : `rgba(56, 189, 248, ${pulse * 0.8})`;
            ctx.beginPath();
            ctx.arc(cx + b.w * 0.5, y - 3, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(148,163,184,0.45)";
            ctx.fillRect(cx + b.w * 0.5 - 0.5, y - 3, 1, 3);
          }

          ctx.fillStyle = theme.windowColor;
          for (let wy = y + 6; wy < skyH - 8; wy += 9) {
            for (let wx = cx + 5; wx < cx + b.w - 6; wx += 8) {
              if ((wx + wy + b.litSeed) % 5 === 0) {
                ctx.fillRect(wx, wy, 3, 4);
              }
            }
          }
        }
        cx += b.w + 6;
      }
    }
  }

  drawTrees(ctx, w, skyH, scroll, theme) {
    const step = 54;
    const offset = -(scroll % step);
    for (let x = offset - step; x < w + step; x += step) {
      const idx = Math.round((x + scroll) / step);
      const r = 16 + Math.abs(Math.sin(idx * 2.1)) * 12;
      ctx.fillStyle = idx % 2 === 0 ? theme.treeColor : theme.treeLight;
      ctx.beginPath();
      ctx.arc(x, skyH - r * 0.3, r, Math.PI, 0);
      ctx.lineTo(x + r, skyH);
      ctx.lineTo(x - r, skyH);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawGuardrailAndLamps(ctx, w, roadTop, scroll, theme) {
    ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
    ctx.fillRect(0, roadTop - 15, w, 3.5);
    ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
    ctx.fillRect(0, roadTop - 8, w, 2.5);

    const postGap = 64;
    const postOff = -(scroll % postGap);
    ctx.fillStyle = "#475569";
    for (let x = postOff - postGap; x < w + postGap; x += postGap) {
      ctx.fillRect(x, roadTop - 17, 3.5, 17);
    }

    const lampPositions = [];
    const lampGap = 250;
    const lampOff = -(scroll % lampGap);
    for (let x = lampOff - lampGap; x < w + lampGap; x += lampGap) {
      lampPositions.push(x);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x - 2, roadTop - 72, 4, 72);
      ctx.fillRect(x - 10, roadTop - 72, 20, 4);

      const glow = ctx.createRadialGradient(x, roadTop - 66, 2, x, roadTop - 52, 56);
      glow.addColorStop(0, "rgba(255, 250, 215, 0.94)");
      glow.addColorStop(0.28, theme.lampGlow);
      glow.addColorStop(1, "rgba(255, 245, 195, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, roadTop - 52, 56, 0, Math.PI * 2);
      ctx.fill();
    }
    return lampPositions;
  }

  drawLampReflections(ctx, lampPositions, roadTop, roadH, theme) {
    ctx.save();
    for (const x of lampPositions) {
      const ref = ctx.createLinearGradient(x, roadTop, x, roadTop + roadH * 0.45);
      ref.addColorStop(0, theme.lampGlow);
      ref.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = ref;
      ctx.beginPath();
      ctx.ellipse(x, roadTop + roadH * 0.14, 34, roadH * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawCarReflection(ctx, x, y, w, h, racer, theme) {
    ctx.save();
    if (theme.rain || racer.isPlayer) {
      const hGlow = ctx.createRadialGradient(
        x + w * 0.62,
        y + h * 0.56,
        2,
        x + w * 0.62,
        y + h * 0.56,
        w * 0.45
      );
      hGlow.addColorStop(0, "rgba(254, 249, 195, 0.22)");
      hGlow.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = hGlow;
      ctx.beginPath();
      ctx.ellipse(x + w * 0.62, y + h * 0.58, w * 0.45, h * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tColor = racer.braking ? "rgba(255, 45, 45, 0.42)" : "rgba(239, 68, 68, 0.18)";
    const tGlow = ctx.createRadialGradient(
      x - w * 0.46,
      y + h * 0.52,
      2,
      x - w * 0.46,
      y + h * 0.52,
      w * 0.26
    );
    tGlow.addColorStop(0, tColor);
    tGlow.addColorStop(1, "rgba(239,68,68,0)");
    ctx.fillStyle = tGlow;
    ctx.beginPath();
    ctx.ellipse(x - w * 0.46, y + h * 0.52, w * 0.26, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawDistanceMarker(ctx, x, roadTop, roadH, label) {
    ctx.save();
    ctx.fillStyle = "rgba(226, 232, 240, 0.12)";
    ctx.fillRect(x - 1, roadTop + 8, 2, roadH - 16);

    ctx.fillStyle = "rgba(13, 19, 29, 0.82)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 22, roadTop - 28, 44, 18, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, roadTop - 19);
    ctx.restore();
  }

  drawGantryPost(ctx, x, roadTop, label, accent) {
    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - 3, roadTop - 44, 6, 44);
    ctx.fillStyle = "#0d131d";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - 34, roadTop - 54, 68, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = "800 10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, roadTop - 43);
    ctx.restore();
  }

  drawCheckeredLine(ctx, x, y, height, width) {
    const cols = 4;
    const cell = width / cols;
    const rows = Math.ceil(height / cell);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#f8fafc" : "#0f172a";
        ctx.fillRect(x + c * cell, y + r * cell, cell, Math.min(cell, y + height - (y + r * cell)));
      }
    }
  }

  drawSpeedLines(ctx, rightX, centerY, carH, factor) {
    const count = Math.min(6, Math.floor(2 + factor * 5));
    ctx.save();
    for (let i = 0; i < count; i++) {
      const len = 22 + factor * 56 + (i % 2) * 14;
      const ly = centerY - carH * 0.34 + (i / Math.max(1, count - 1)) * (carH * 0.64);
      const grad = ctx.createLinearGradient(rightX - len, ly, rightX, ly);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(1, "rgba(186,230,253,0.6)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rightX - len, ly);
      ctx.lineTo(rightX, ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCar(ctx, { x, y, w, h, car, wheelAngle, pitch, braking, headlight, highlightGlow, exhaustFlame, nitroActive }) {
    ctx.save();
    ctx.translate(x, y);

    // Ground shadow stays flat on tarmac
    ctx.fillStyle = "rgba(0,0,0,0.44)";
    ctx.beginPath();
    ctx.ellipse(0, h * 0.43, w * 0.49, h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pitch body subtly around axle center
    ctx.rotate(pitch || 0);

    // Exhaust flame when pushing high speed / streak / Nitro
    if (exhaustFlame || nitroActive) {
      const flicker = 0.8 + Math.random() * 0.65;
      const flameLen = w * (nitroActive ? 0.42 : 0.24) * flicker;
      const flameTint = nitroActive ? "#38bdf8" : car.flameColor || "#38bdf8";
      const fg = ctx.createLinearGradient(-w * 0.48, h * 0.14, -w * 0.48 - flameLen, h * 0.14);
      fg.addColorStop(0, "#ffffff");
      fg.addColorStop(0.28, flameTint);
      fg.addColorStop(0.72, flameTint);
      fg.addColorStop(1, "rgba(14,165,233,0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-w * 0.47, h * (nitroActive ? 0.05 : 0.08));
      ctx.lineTo(-w * 0.48 - flameLen, h * 0.14);
      ctx.lineTo(-w * 0.47, h * (nitroActive ? 0.23 : 0.2));
      ctx.closePath();
      ctx.fill();
    }

    // Headlight beam
    if (headlight) {
      const beam = ctx.createLinearGradient(w * 0.42, 0, w * 1.28, 0);
      beam.addColorStop(0, "rgba(254, 249, 195, 0.36)");
      beam.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(w * 0.42, -h * 0.04);
      ctx.lineTo(w * 1.28, -h * 0.32);
      ctx.lineTo(w * 1.28, h * 0.38);
      ctx.lineTo(w * 0.42, h * 0.18);
      ctx.closePath();
      ctx.fill();
    }

    if (highlightGlow) {
      ctx.shadowColor = car.isPro ? "rgba(251, 191, 36, 0.7)" : "rgba(16, 185, 129, 0.44)";
      ctx.shadowBlur = car.isPro ? 22 : 16;
    }

    // Rear spoiler
    if (car.style === "sport" || car.style === "super" || car.style === "hyper") {
      ctx.fillStyle = car.accent || "#fff";
      ctx.fillRect(-w * 0.49, -h * 0.35, w * 0.12, h * 0.08);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-w * 0.45, -h * 0.28, w * 0.04, h * 0.22);
    }

    // Metallic body gradient
    const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.3);
    bodyGrad.addColorStop(0, car.body);
    bodyGrad.addColorStop(1, car.bodyDark || car.body);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, h * 0.24);
    ctx.lineTo(-w * 0.48, -h * 0.02);
    ctx.lineTo(-w * 0.34, -h * 0.18);
    if (car.style === "muscle") {
      ctx.lineTo(-w * 0.22, -h * 0.48);
      ctx.lineTo(w * 0.1, -h * 0.48);
      ctx.lineTo(w * 0.22, -h * 0.16);
    } else if (car.style === "super" || car.style === "hyper") {
      ctx.lineTo(-w * 0.12, -h * 0.42);
      ctx.lineTo(w * 0.14, -h * 0.42);
      ctx.lineTo(w * 0.34, -h * 0.12);
    } else if (car.style === "compact") {
      ctx.lineTo(-w * 0.26, -h * 0.5);
      ctx.lineTo(w * 0.12, -h * 0.5);
      ctx.lineTo(w * 0.26, -h * 0.14);
    } else {
      ctx.lineTo(-w * 0.18, -h * 0.46);
      ctx.lineTo(w * 0.12, -h * 0.46);
      ctx.lineTo(w * 0.28, -h * 0.14);
    }
    ctx.lineTo(w * 0.47, -h * 0.04);
    ctx.quadraticCurveTo(w * 0.51, h * 0.12, w * 0.46, h * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Gloss stripe
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.roundRect(-w * 0.4, -h * 0.06, w * 0.82, h * 0.09, 4);
    ctx.fill();

    // Accent rocker
    ctx.fillStyle = car.accent || "#fff";
    ctx.fillRect(-w * 0.26, h * 0.19, w * 0.52, h * 0.055);

    // Exotic side intake on supercars
    if (car.style === "super") {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.moveTo(-w * 0.12, h * 0.02);
      ctx.lineTo(w * 0.02, h * 0.02);
      ctx.lineTo(-w * 0.01, h * 0.13);
      ctx.lineTo(-w * 0.14, h * 0.13);
      ctx.closePath();
      ctx.fill();
    }

    // Hypercar cyan aero accent stripe
    if (car.style === "hyper") {
      ctx.fillStyle = car.accent || "#38bdf8";
      ctx.fillRect(-w * 0.24, h * 0.12, w * 0.46, h * 0.04);
    }

    // Windshield
    ctx.fillStyle = car.window || "#1e293b";
    ctx.beginPath();
    ctx.moveTo(-w * 0.23, -h * 0.15);
    ctx.lineTo(-w * 0.14, -h * 0.38);
    ctx.lineTo(w * 0.09, -h * 0.38);
    ctx.lineTo(w * 0.21, -h * 0.15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, -h * 0.36);
    ctx.lineTo(w * 0.07, -h * 0.36);
    ctx.lineTo(0, -h * 0.17);
    ctx.lineTo(-w * 0.11, -h * 0.17);
    ctx.closePath();
    ctx.fill();

    // Headlight & brake light
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(w * 0.41, -h * 0.03, w * 0.06, h * 0.11);

    ctx.fillStyle = braking ? "#ff2020" : "#991b1b";
    if (braking) {
      ctx.shadowColor = "#ff2b2b";
      ctx.shadowBlur = 18;
    }
    ctx.fillRect(-w * 0.48, -h * 0.03, w * 0.06, h * 0.12);
    ctx.shadowBlur = 0;

    // Wheels
    const wheelR = h * 0.28;
    this.drawWheel(ctx, -w * 0.28, h * 0.26, wheelR, wheelAngle);
    this.drawWheel(ctx, w * 0.27, h * 0.26, wheelR, wheelAngle);

    ctx.restore();
  }

  drawWheel(ctx, cx, cy, r, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "#0b1120";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i * Math.PI) / 2) * r * 0.52, Math.sin((i * Math.PI) / 2) * r * 0.52);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRacerBadge(ctx, rightX, y, racer, phase) {
    ctx.save();
    if (racer.isPlayer) {
      const label = phase === "lobby" || phase === "countdown" ? "YOU" : `#${racer.place}`;
      const badgeW = 54;
      const badgeH = 26;
      const x = rightX - badgeW;
      const top = y - badgeH / 2;

      ctx.fillStyle =
        phase === "lobby" || phase === "countdown"
          ? "#e11d48"
          : racer.place === 1
            ? "#10b981"
            : "#0ea5e9";
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, top, badgeW, badgeH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 13px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x + badgeW / 2, y + 0.5);
    } else {
      ctx.font = "600 11.5px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const textW = ctx.measureText(racer.name).width;
      ctx.fillStyle = "rgba(9, 17, 28, 0.65)";
      ctx.beginPath();
      ctx.roundRect(rightX - textW - 12, y - 10, textW + 14, 20, 6);
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(racer.name, rightX - 5, y + 0.5);
    }
    ctx.restore();
  }

  updateAndDrawSplashes(ctx, w, roadTop, roadH, dt) {
    if (this.rainSplashes.length < 24 && Math.random() < 0.7) {
      this.rainSplashes.push({
        x: Math.random() * w,
        y: roadTop + 8 + Math.random() * (roadH - 16),
        r: 1.5,
        life: 1
      });
    }
    ctx.save();
    for (let i = this.rainSplashes.length - 1; i >= 0; i--) {
      const s = this.rainSplashes[i];
      s.r += 24 * dt;
      s.life -= 2.4 * dt;
      if (s.life <= 0) {
        this.rainSplashes.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(210, 238, 255, ${s.life * 0.35})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  updateAndDrawSpray(ctx, dt, cameraX, playerAnchorX = this.width * 0.5) {
    ctx.save();
    for (let i = this.sprayParticles.length - 1; i >= 0; i--) {
      const p = this.sprayParticles[i];
      p.worldX += p.vx * dt;
      p.y += p.vy * dt;
      p.r += (p.smoke ? 16 : 9) * dt;
      p.life -= (p.smoke ? 1.8 : 2.3) * dt;
      if (p.life <= 0) {
        this.sprayParticles.splice(i, 1);
        continue;
      }
      const sx = playerAnchorX + (p.worldX - cameraX);
      ctx.fillStyle = p.smoke
        ? `rgba(226, 232, 240, ${p.alpha * p.life})`
        : `rgba(186, 230, 253, ${p.alpha * p.life})`;
      ctx.beginPath();
      ctx.arc(sx, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawRain(ctx, w, h, dt) {
    ctx.save();
    ctx.strokeStyle = "rgba(200, 232, 255, 0.34)";
    ctx.lineWidth = 1.2;
    for (const drop of this.rainDrops) {
      drop.y += drop.speed * dt * 1.45;
      drop.x -= drop.speed * dt * 0.2;
      if (drop.y > 1.05) {
        drop.y = -0.05;
        drop.x = Math.random() * 1.2;
      }
      if (drop.x < -0.05) drop.x = 1.05;
      const px = drop.x * w;
      const py = drop.y * h;
      ctx.globalAlpha = drop.alpha;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - drop.len * 0.22, py + drop.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  updateAndDrawLightning(ctx, w, skyH, dt, onThunder) {
    this.nextLightningIn -= dt;
    if (this.nextLightningIn <= 0) {
      this.nextLightningIn = 8 + Math.random() * 11;
      this.lightningFlash = 1;
      // Generate jagged distant bolt
      let bx = w * (0.15 + Math.random() * 0.7);
      const pts = [{ x: bx, y: 0 }];
      const segs = 6;
      for (let i = 1; i <= segs; i++) {
        bx += (Math.random() - 0.5) * 34;
        pts.push({ x: bx, y: (i / segs) * skyH * 0.85 });
      }
      this.lightningBolt = pts;
      if (typeof onThunder === "function") onThunder();
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.1);
      if (this.lightningBolt && this.lightningFlash > 0.35) {
        ctx.save();
        ctx.strokeStyle = `rgba(235, 248, 255, ${this.lightningFlash * 0.9})`;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = "#7dd3fc";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        this.lightningBolt.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawSceneCallouts(ctx, callouts, dt, anchorX, anchorY) {
    ctx.save();
    for (let i = callouts.length - 1; i >= 0; i--) {
      const c = callouts[i];
      c.y -= 36 * dt;
      c.life -= 0.9 * dt;
      if (c.life <= 0) {
        callouts.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 1.4));
      ctx.font = "800 13px 'Plus Jakarta Sans', system-ui, sans-serif";
      const tw = ctx.measureText(c.text).width;
      const px = anchorX + (c.ox || 0);
      const py = anchorY - 46 + c.y;

      ctx.fillStyle = "rgba(13, 19, 29, 0.88)";
      ctx.strokeStyle = c.color || "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px - tw / 2 - 10, py - 12, tw + 20, 24, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = c.color || "#7dd3fc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.text, px, py + 0.5);
    }
    ctx.restore();
  }

  updateAndDrawConfetti(ctx, dt) {
    if (!this.confetti.length) return;
    ctx.save();
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 320 * dt;
      c.rot += c.vrot * dt;
      c.life -= 0.42 * dt;
      if (c.life <= 0) {
        this.confetti.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.max(0, c.life);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.66);
      ctx.restore();
    }
    ctx.restore();
  }
}
