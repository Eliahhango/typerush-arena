// Web Audio API synthesizer: key clicks, countdown, dynamic engine hum, rain ambience, tire screech, turbo whoosh

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;

    // Continuous engine + rain nodes
    this.engineOsc = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;

    this.rainSource = null;
    this.rainFilter = null;
    this.rainGain = null;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    if (!this.enabled) {
      this.fadeOutContinuous();
    }
  }

  ensureContinuousNodes() {
    const ctx = this.ensure();
    if (!ctx) return null;

    if (!this.engineOsc) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.value = 58;
      sub.type = "triangle";
      sub.frequency.value = 29;

      filter.type = "lowpass";
      filter.frequency.value = 180;
      filter.Q.value = 2.2;

      gain.gain.value = 0;

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      sub.start();

      this.engineOsc = osc;
      this.engineSub = sub;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    if (!this.rainSource) {
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish noise
        output[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = output[i];
        output[i] *= 2.4;
      }

      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 950;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.rainSource = source;
      this.rainFilter = filter;
      this.rainGain = gain;
    }

    return ctx;
  }

  updateTelemetry({ phase, wpm = 0, braking = false, isRainy = false, pitchMult = 1 }) {
    if (!this.enabled) return;
    if (phase !== "racing") {
      this.fadeOutContinuous();
      return;
    }

    const ctx = this.ensureContinuousNodes();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Engine pitch & filter track WPM smoothly and reflect active car tone
    const norm = Math.min(1.25, Math.max(0, wpm) / 100);
    const targetFreq = (braking ? 48 : 58 + norm * 78) * pitchMult;
    const targetFilter = braking ? 130 : 190 + norm * 420;
    const targetGain = braking ? 0.012 : 0.014 + norm * 0.022;

    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.engineSub.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(targetFilter, now, 0.1);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.1);

    // Subtle rain bed on wet tracks
    const rainVol = isRainy ? 0.022 : 0;
    this.rainGain.gain.setTargetAtTime(rainVol, now, 0.25);
  }

  fadeOutContinuous() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, now, 0.18);
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.22);
  }

  playTone(freq, duration = 0.08, type = "sine", volume = 0.075, endFreq = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playKey(isSpace = false) {
    this.playTone(isSpace ? 215 : 350 + Math.random() * 55, 0.032, "triangle", 0.04, 145);
  }

  playBackspace() {
    this.playTone(270, 0.04, "sine", 0.04, 175);
  }

  playError() {
    // Tire screech + short brake buzz
    const ctx = this.ensure();
    if (!ctx) return;
    this.playTone(165, 0.14, "sawtooth", 0.05, 86);
    this.playTone(980, 0.11, "triangle", 0.018, 620);
  }

  playNitro() {
    // Turbo blow-off whoosh
    this.playTone(260, 0.28, "sawtooth", 0.04, 780);
    this.playTone(520, 0.34, "triangle", 0.05, 1120);
  }

  playOvertake(isFirst = false) {
    if (isFirst) {
      this.playTone(660, 0.12, "triangle", 0.065, 880);
      setTimeout(() => this.playTone(990, 0.18, "triangle", 0.07), 85);
    } else {
      this.playTone(520, 0.09, "triangle", 0.05, 700);
    }
  }

  playThunder() {
    // Soft distant thunder rumble
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 1.6;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      const env = Math.sin((i / data.length) * Math.PI);
      data[i] = last * env * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 140;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  playCountdown(step) {
    if (step === "go") {
      this.playTone(880, 0.24, "triangle", 0.085, 1046);
    } else if (step === "set") {
      this.playTone(540, 0.11, "triangle", 0.065);
    } else {
      this.playTone(420, 0.11, "triangle", 0.065);
    }
  }

  playFinish(place) {
    this.fadeOutContinuous();
    const notes = place === 1 ? [523, 659, 784, 1046] : [440, 523, 659];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.22, "triangle", 0.075), i * 110);
    });
  }
}

export const soundEngine = new SoundEngine();
