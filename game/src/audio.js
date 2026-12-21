// WebAudio soundscape, all synthesized: piston engine, slipstream wind, ring
// chimes, cargo thuds, stall horn, splash and a slow dawn pad. No audio files.
export class EmberAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.padTimer = 0;
    this.chordStep = 0;
  }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620; filter.Q.value = 2;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc = [0, 7].map((detune) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = 58; o.detune.value = detune;
      o.connect(filter); o.start();
      return o;
    });
    this.engineFilter = filter;
    // Wind: looped noise buffer, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900; windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    wind.connect(windFilter); windFilter.connect(this.windGain); this.windGain.connect(this.master);
    wind.start();
  }

  update(dt, throttle, speedKt, stalled) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 86 + (stalled ? -9 : 0);
    for (const o of this.engineOsc) o.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(420 + throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(0.05 + throttle * 0.11, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, speedKt / 1600), t, 0.15);
    this.padTimer -= dt;
    if (this.padTimer <= 0) { this.padTimer = 7; this.dawnPad(); }
  }

  dawnPad() {
    if (!this.ctx) return;
    const chords = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [165, 208, 247]];
    const chord = chords[this.chordStep++ % chords.length];
    const t = this.ctx.currentTime;
    for (const f of chord) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.022, t + 2.2);
      g.gain.linearRampToValueAtTime(0, t + 7);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 7.1);
    }
  }

  tone(freq, dur = 0.18, type = 'sine', gain = 0.16, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noiseBurst(dur = 0.3, freq = 500, gain = 0.2) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  ringChime(centred) { [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.34, 'sine', 0.15, i * 0.07)); if (centred) this.tone(2093, 0.5, 'sine', 0.13, 0.22); }
  cargoThud() { this.noiseBurst(0.28, 240, 0.3); this.tone(82, 0.3, 'sine', 0.22); }
  splash() { this.noiseBurst(0.7, 1100, 0.22); }
  scrape() { this.noiseBurst(0.4, 2600, 0.16); }
  stallHorn() { this.tone(392, 0.16, 'square', 0.05); }
  featFanfare() { [659, 880, 1109].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.14, i * 0.09)); }
  legComplete() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.15, i * 0.11)); }
  crash() { this.noiseBurst(1.1, 300, 0.4); this.tone(55, 1, 'sine', 0.3); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
