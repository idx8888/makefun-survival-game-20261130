// audio.js — procedural sound for EMBERFALL. No audio files: every effect is a
// small WebAudio gesture (chop thock, pickup chime, bite snarl, wolf howl, build knock).

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.1, low = 800) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'swing': this.noise(0.08, 0.05, 2400); break;
      case 'chop': this.noise(0.09, 0.14, 900); this.tone(140, 0.07, 'triangle', 0.1); break;
      case 'gather': this.tone(660, 0.09, 'sine', 0.1); this.tone(880, 0.12, 'sine', 0.1); break;
      case 'eat': this.tone(320, 0.08, 'triangle', 0.1, 480); break;
      case 'build': this.tone(220, 0.1, 'square', 0.08); this.noise(0.08, 0.1, 700); break;
      case 'deny': this.tone(160, 0.14, 'square', 0.07, 110); break;
      case 'hit-wolf': this.noise(0.12, 0.16, 1200); this.tone(180, 0.1, 'sawtooth', 0.08, 90); break;
      case 'wolf-down': this.tone(220, 0.3, 'sawtooth', 0.1, 60); break;
      case 'bite': this.noise(0.14, 0.18, 600); this.tone(90, 0.2, 'sawtooth', 0.12, 55); break;
      case 'howl': this.tone(420, 0.9, 'sine', 0.06, 640); break;
      case 'night-falls': this.tone(196, 0.5, 'triangle', 0.09, 130); break;
      case 'dawn': this.tone(523, 0.16, 'sine', 0.09); this.tone(659, 0.16, 'sine', 0.09); this.tone(784, 0.3, 'sine', 0.09); break;
      case 'death': this.tone(220, 0.8, 'sawtooth', 0.1, 55); break;
      case 'select': this.tone(520, 0.08, 'sine', 0.1, 780); break;
      default: break;
    }
  }
}
