// Garuda Strikers — every sound is synthesised with WebAudio, no audio files.
// One job: kick thumps, whistles, crowd cheers and the goal horn.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  // Browsers only allow audio after a user gesture; call from the first click/key.
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      // No audio on this machine: the game plays silent, never crashes.
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  ready() {
    return !!this.ctx && !this.muted && this.ctx.state === 'running';
  }

  tone({ freq = 440, freqEnd = null, type = 'sine', seconds = 0.15, gain = 0.25, delay = 0 }) {
    if (!this.ready()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // A short burst of filtered noise: the body of a kick, a whistle's air, a cheer.
  noise({ seconds = 0.2, gain = 0.3, filterFreq = 1200, filterEnd = null, type = 'bandpass', delay = 0 }) {
    if (!this.ready()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (filterEnd !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterEnd), t0 + seconds);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  kick(power = 0.5) {
    this.tone({ freq: 150, freqEnd: 55, type: 'sine', seconds: 0.12, gain: 0.35 + 0.3 * power });
    this.noise({ seconds: 0.06, gain: 0.2, filterFreq: 900, filterEnd: 300 });
  }

  pass() {
    this.tone({ freq: 220, freqEnd: 110, type: 'triangle', seconds: 0.08, gain: 0.18 });
  }

  bounce() {
    this.tone({ freq: 110, freqEnd: 70, type: 'sine', seconds: 0.07, gain: 0.12 });
  }

  click() {
    this.tone({ freq: 660, freqEnd: 880, type: 'triangle', seconds: 0.06, gain: 0.15 });
  }

  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      const d = i * 0.28;
      // A pea whistle is a loud tone with a fast wobble; approximate with two detuned squares.
      this.tone({ freq: 2150, type: 'square', seconds: 0.22, gain: 0.07, delay: d });
      this.tone({ freq: 2280, type: 'square', seconds: 0.22, gain: 0.07, delay: d });
      this.noise({ seconds: 0.22, gain: 0.1, filterFreq: 2600, delay: d });
    }
  }

  // A crowd roar: noise that swells, holds, then fades over ~2 seconds.
  cheer() {
    if (!this.ready()) return;
    const t0 = this.ctx.currentTime;
    const seconds = 2.2;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.25);
    g.gain.setValueAtTime(0.5, t0 + 1.1);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  goalHorn() {
    // A stadium horn: a low sawtooth chord, two blasts.
    for (const [delay, seconds] of [[0, 0.55], [0.65, 0.8]]) {
      this.tone({ freq: 233, type: 'sawtooth', seconds, gain: 0.12, delay });
      this.tone({ freq: 294, type: 'sawtooth', seconds, gain: 0.12, delay });
      this.tone({ freq: 370, type: 'sawtooth', seconds, gain: 0.09, delay });
    }
  }
}
