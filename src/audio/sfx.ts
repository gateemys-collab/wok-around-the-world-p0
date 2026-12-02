/** Lightweight procedural WebAudio sound effects for tactile kitchen & restaurant feedback. */
class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /** Crisp bell ding when taking a customer order */
  orderDing() {
    this.tone(880, 0.14, 'triangle', 0.08, 0);
    this.tone(1320, 0.18, 'sine', 0.06, 0.05);
  }

  /** Warm sizzle-whoosh when starting to cook in wok */
  wokStart() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  /** Triumphant golden wok-hei chime! */
  wokHeiPerfect() {
    this.tone(587.33, 0.12, 'triangle', 0.09, 0);
    this.tone(880, 0.14, 'triangle', 0.09, 0.06);
    this.tone(1174.66, 0.26, 'sine', 0.10, 0.12);
  }

  /** Normal dish plating sound */
  plateReady() {
    this.tone(660, 0.12, 'triangle', 0.07, 0);
    this.tone(784, 0.16, 'sine', 0.06, 0.05);
  }

  /** Warning buzz if dish burnt or customer walked out */
  warnBuzz() {
    this.tone(210, 0.18, 'sawtooth', 0.05, 0);
    this.tone(165, 0.20, 'sawtooth', 0.05, 0.10);
  }

  /** Satisfying cash-register cha-ching on checkout & table clear! */
  coinCheckout() {
    this.tone(1046.5, 0.10, 'sine', 0.08, 0);
    this.tone(1568.0, 0.24, 'triangle', 0.09, 0.06);
  }

  /** Cheerful pop on unlocking / saving a new recipe or upgrade */
  unlockPop() {
    this.tone(523.25, 0.10, 'triangle', 0.08, 0);
    this.tone(659.25, 0.10, 'triangle', 0.08, 0.06);
    this.tone(1046.5, 0.22, 'sine', 0.09, 0.12);
  }

  /** Snappy tactile plop when adding an ingredient to the wok assembly */
  ingredientPlop(pitchIdx = 0) {
    const base = 420 + pitchIdx * 55;
    this.tone(base, 0.07, 'triangle', 0.075, 0);
    this.tone(base * 1.25, 0.06, 'sine', 0.05, 0.03);
  }

  /** Crisp water splash when washing dirty plates at the sink */
  washSplash() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    this.tone(1180, 0.12, 'sine', 0.05, 0.06);
  }

  /** Gentle rising chime for pouring soothing hot oolong tea */
  teaPour() {
    this.tone(440, 0.10, 'sine', 0.06, 0);
    this.tone(554.37, 0.12, 'sine', 0.06, 0.07);
    this.tone(659.25, 0.18, 'sine', 0.06, 0.14);
  }

  /** Thud + crisp chime when restocking from the stainless fridge */
  fridgeRestock() {
    this.tone(240, 0.08, 'triangle', 0.07, 0);
    this.tone(740, 0.14, 'triangle', 0.06, 0.05);
  }
}

export const sfx = new SoundFX();
