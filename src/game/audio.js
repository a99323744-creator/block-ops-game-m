// Fully procedural audio: SFX + generative background music (no external assets).
class AudioSys {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.7, music: 0.35 };
    this.musicMode = null;
    this.timer = null;
    this.step = 0;
    this.nextTime = 0;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.musicGain = ctx.createGain(); this.musicGain.connect(this.master);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.setVolumes(this.vol.master, this.vol.music);
  }
  setVolumes(m, mu) {
    this.vol.master = m; this.vol.music = mu;
    if (!this.ctx) return;
    this.master.gain.value = m;
    this.musicGain.gain.value = mu;
  }
  _out(vol, pan) {
    const ctx = this.ctx;
    const g = ctx.createGain(); g.gain.value = vol;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p); p.connect(this.sfx);
    } else g.connect(this.sfx);
    return g;
  }
  _noise(o) {
    const ctx = this.ctx, t = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.7;
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.gain, t + (o.attack || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(o.out);
    src.start(t, Math.random() * 1.5, o.dur + 0.05);
  }
  _tone(o) {
    const ctx = this.ctx, t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.gain, t + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(o.out);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }

  play(name, vol = 1, pan = 0) {
    if (!this.ctx || vol < 0.01) return;
    const out = this._out(vol, pan);
    const N = (o) => this._noise({ out, ...o });
    const T = (o) => this._tone({ out, ...o });
    switch (name) {
      case 'ar':
        N({ f0: 3200, f1: 500, dur: 0.14, gain: 0.7, q: 0.8 }); N({ type: 'bandpass', f0: 1500, f1: 700, dur: 0.07, gain: 0.5, q: 1 });
        T({ f0: 160, f1: 50, dur: 0.12, gain: 0.8, type: 'triangle' }); break;
      case 'smg':
        N({ f0: 4200, f1: 800, dur: 0.1, gain: 0.55, q: 0.8 }); T({ f0: 220, f1: 70, dur: 0.08, gain: 0.55, type: 'triangle' }); break;
      case 'pistol':
        N({ f0: 3600, f1: 600, dur: 0.16, gain: 0.7, q: 0.9 }); N({ type: 'highpass', f0: 2500, dur: 0.05, gain: 0.35 });
        T({ f0: 200, f1: 60, dur: 0.12, gain: 0.7, type: 'triangle' }); break;
      case 'shotgun':
        N({ f0: 2800, f1: 200, dur: 0.38, gain: 1.0, q: 0.6 }); N({ type: 'bandpass', f0: 900, f1: 300, dur: 0.2, gain: 0.7, q: 0.8 });
        T({ f0: 110, f1: 30, dur: 0.3, gain: 1.0, type: 'triangle' }); break;
      case 'sniper':
        N({ f0: 5000, f1: 150, dur: 0.7, gain: 1.0, q: 0.6 }); N({ type: 'highpass', f0: 3000, dur: 0.06, gain: 0.7 });
        T({ f0: 130, f1: 25, dur: 0.5, gain: 1.1, type: 'triangle' });
        N({ f0: 700, f1: 120, dur: 0.9, gain: 0.25, delay: 0.12 }); break;
      case 'enemyShot':
        N({ f0: 2600, f1: 400, dur: 0.14, gain: 0.6 }); T({ f0: 150, f1: 50, dur: 0.1, gain: 0.6, type: 'triangle' }); break;
      case 'reload_out':
        N({ type: 'bandpass', f0: 2200, dur: 0.05, gain: 0.5, q: 3 }); T({ f0: 600, f1: 300, dur: 0.06, gain: 0.25, type: 'square' });
        N({ type: 'lowpass', f0: 600, dur: 0.12, gain: 0.35, delay: 0.1 }); break;
      case 'reload_in':
        N({ type: 'bandpass', f0: 1800, dur: 0.06, gain: 0.6, q: 4 }); T({ f0: 900, f1: 500, dur: 0.05, gain: 0.3, type: 'square' });
        N({ type: 'bandpass', f0: 3000, dur: 0.04, gain: 0.5, q: 5, delay: 0.12 }); break;
      case 'bolt':
        N({ type: 'bandpass', f0: 1400, dur: 0.07, gain: 0.55, q: 3 }); T({ f0: 400, f1: 200, dur: 0.06, gain: 0.3, type: 'square' });
        N({ type: 'bandpass', f0: 2000, dur: 0.06, gain: 0.55, q: 3, delay: 0.18 }); break;
      case 'pump':
        N({ type: 'bandpass', f0: 900, dur: 0.09, gain: 0.7, q: 2 }); T({ f0: 300, f1: 140, dur: 0.08, gain: 0.35, type: 'square' });
        N({ type: 'bandpass', f0: 1300, dur: 0.07, gain: 0.7, q: 2, delay: 0.14 }); break;
      case 'shell':
        N({ type: 'bandpass', f0: 1600, dur: 0.05, gain: 0.5, q: 4 }); T({ f0: 700, f1: 400, dur: 0.05, gain: 0.25, type: 'square' }); break;
      case 'click':
        N({ type: 'highpass', f0: 3000, dur: 0.03, gain: 0.4 }); T({ f0: 1200, f1: 800, dur: 0.03, gain: 0.15, type: 'square' }); break;
      case 'draw':
        N({ type: 'bandpass', f0: 1000, f1: 1800, dur: 0.12, gain: 0.35, q: 1.5 }); break;
      case 'step':
        N({ f0: 500 + Math.random() * 250, f1: 150, dur: 0.07, gain: 0.5, q: 0.6 }); break;
      case 'land':
        N({ f0: 400, f1: 80, dur: 0.14, gain: 0.8 }); T({ f0: 90, f1: 40, dur: 0.12, gain: 0.5 }); break;
      case 'explosion':
        N({ f0: 2200, f1: 60, dur: 1.5, gain: 1.3, q: 0.5 }); N({ f0: 600, f1: 40, dur: 2.0, gain: 0.8, delay: 0.05 });
        T({ f0: 90, f1: 22, dur: 1.2, gain: 1.4, type: 'sine' }); break;
      case 'impact':
        N({ type: 'bandpass', f0: 1800 + Math.random() * 800, f1: 700, dur: 0.06, gain: 0.45, q: 1.5 }); break;
      case 'bounce':
        T({ f0: 500, f1: 300, dur: 0.05, gain: 0.3, type: 'square' }); N({ type: 'bandpass', f0: 1500, dur: 0.04, gain: 0.3, q: 2 }); break;
      case 'pin':
        N({ type: 'highpass', f0: 2500, dur: 0.05, gain: 0.5 }); T({ f0: 1500, f1: 1000, dur: 0.06, gain: 0.2, type: 'square' }); break;
      case 'hit':
        T({ f0: 1800, f1: 1400, dur: 0.05, gain: 0.35, type: 'square' }); break;
      case 'headshot':
        T({ f0: 2400, f1: 1800, dur: 0.07, gain: 0.4, type: 'square' }); T({ f0: 1200, dur: 0.1, gain: 0.25, type: 'sine', delay: 0.03 }); break;
      case 'kill':
        T({ f0: 700, f1: 700, dur: 0.1, gain: 0.3, type: 'square' }); T({ f0: 1050, dur: 0.18, gain: 0.3, type: 'square', delay: 0.09 }); break;
      case 'hurt':
        T({ f0: 180, f1: 90, dur: 0.18, gain: 0.7, type: 'sawtooth' }); N({ f0: 700, f1: 200, dur: 0.15, gain: 0.4 }); break;
      case 'death':
        T({ f0: 300, f1: 40, dur: 0.9, gain: 0.8, type: 'sawtooth' }); N({ f0: 900, f1: 80, dur: 0.8, gain: 0.5 }); break;
      case 'pickup':
        T({ f0: 600, dur: 0.08, gain: 0.3, type: 'triangle' }); T({ f0: 900, dur: 0.1, gain: 0.3, type: 'triangle', delay: 0.07 }); T({ f0: 1200, dur: 0.14, gain: 0.3, type: 'triangle', delay: 0.14 }); break;
      case 'ui':
        T({ f0: 520, f1: 380, dur: 0.07, gain: 0.25, type: 'square' }); N({ type: 'highpass', f0: 3500, dur: 0.03, gain: 0.2 }); break;
      case 'hover':
        T({ f0: 900, dur: 0.03, gain: 0.08, type: 'sine' }); break;
      case 'start':
        T({ f0: 110, f1: 220, dur: 0.5, gain: 0.5, type: 'sawtooth' }); T({ f0: 165, f1: 330, dur: 0.5, gain: 0.3, type: 'sawtooth' });
        N({ f0: 300, f1: 3000, dur: 0.5, gain: 0.3 }); break;
      case 'wave':
        T({ f0: 220, dur: 0.25, gain: 0.4, type: 'square' }); T({ f0: 330, dur: 0.25, gain: 0.4, type: 'square', delay: 0.25 }); T({ f0: 440, dur: 0.5, gain: 0.4, type: 'square', delay: 0.5 }); break;
      case 'win':
        [392, 494, 587, 784].forEach((f, i) => T({ f0: f, dur: 0.3, gain: 0.35, type: 'triangle', delay: i * 0.16 })); break;
      case 'lose':
        [330, 277, 233, 165].forEach((f, i) => T({ f0: f, dur: 0.4, gain: 0.35, type: 'sawtooth', delay: i * 0.22 })); break;
      case 'tick':
        T({ f0: 1000, dur: 0.04, gain: 0.2, type: 'square' }); break;
      default: break;
    }
  }

  // ---- music ----
  startMusic(mode) {
    if (!this.ctx) return;
    if (this.musicMode === mode && this.timer) return;
    this.stopMusic();
    this.musicMode = mode;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this._schedule(), 90);
  }
  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.musicMode = null;
  }
  _schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const bpm = this.musicMode === 'menu' ? 78 : 104;
    const stepDur = 60 / bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.3) {
      this._musicStep(this.step, this.nextTime, stepDur);
      this.nextTime += stepDur; this.step++;
    }
  }
  _mNote(freq, t, dur, type, gain, lp) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  _mNoise(t, dur, gain, type, freq) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.musicGain);
    s.start(t, Math.random(), dur + 0.05);
  }
  _musicStep(step, t, sd) {
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const bar = Math.floor(step / 16) % 8, s = step % 16;
    // progression in A minor: Am F C G  (roots as midi)
    const roots = [45, 41, 48, 43, 45, 41, 43, 40];
    const root = roots[bar];
    if (this.musicMode === 'menu') {
      if (s === 0) {
        [0, 7, 12, 15].forEach((iv) => this._mNote(hz(root + 12 + iv), t, sd * 16, 'sawtooth', 0.05, 700));
        this._mNote(hz(root - 12), t, sd * 16, 'sine', 0.22, 300);
      }
      if (s % 4 === 2) this._mNote(hz(root + 24 + [0, 3, 7, 10][(s >> 2) % 4]), t, sd * 3, 'triangle', 0.07, 2500);
      return;
    }
    // game: driving drums + bass + tension
    if (s === 0 || s === 6 || s === 10) { this._mNote(70, t, 0.2, 'sine', 0.55, 200); }
    if (s === 4 || s === 12) { this._mNoise(t, 0.12, 0.25, 'bandpass', 1800); this._mNote(180, t, 0.08, 'triangle', 0.2, 1000); }
    if (s % 2 === 0) this._mNoise(t, 0.04, 0.07, 'highpass', 7000);
    if (bar % 2 === 1 && s >= 12) this._mNoise(t, 0.05, 0.12, 'bandpass', 2500);
    if (s % 4 === 0 || s === 7 || s === 14) this._mNote(hz(root - 12 + (s === 14 ? 7 : 0)), t, sd * 3, 'sawtooth', 0.16, 420);
    if (s === 0) [0, 7, 12].forEach((iv) => this._mNote(hz(root + 12 + iv), t, sd * 14, 'sawtooth', 0.025, 600));
    if (s === 8 && bar % 4 === 3) this._mNote(hz(root + 24), t, sd * 6, 'triangle', 0.08, 2200);
  }
}

export const audio = new AudioSys();
