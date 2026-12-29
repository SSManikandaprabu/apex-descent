/**
 * Synthesized Web Audio sound engine:
 * - Wind rush (speed-linked bandpass noise)
 * - Urethane wheel rumble (lowpass asphalt noise)
 * - Powerslide screech (resonant high-Q filtered noise)
 * - Water splash (bursty filtered noise)
 * - Jump / land / overtake / crash cues
 * - Light atmospheric chord loop
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.initialized = false;

    this.windGain = null;
    this.windFilter = null;
    this.rumbleGain = null;
    this.rumbleFilter = null;
    this.slideGain = null;
    this.slideFilter = null;
    this.splashGain = null;
    this.splashFilter = null;
    this.musicInterval = null;
    this.chordStep = 0;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(this.ctx.destination);

    const noiseBuffer = this.createNoiseBuffer(3.0);

    // Wind rush
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 0.7;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;
    windSrc.connect(this.windFilter).connect(this.windGain).connect(this.masterGain);
    windSrc.start();

    // Wheel rumble
    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = noiseBuffer;
    rumbleSrc.loop = true;
    this.rumbleFilter = this.ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 150;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0.0;
    rumbleSrc.connect(this.rumbleFilter).connect(this.rumbleGain).connect(this.masterGain);
    rumbleSrc.start();

    // Slide screech
    const slideSrc = this.ctx.createBufferSource();
    slideSrc.buffer = noiseBuffer;
    slideSrc.loop = true;
    this.slideFilter = this.ctx.createBiquadFilter();
    this.slideFilter.type = 'bandpass';
    this.slideFilter.frequency.value = 1850;
    this.slideFilter.Q.value = 5.5;
    this.slideGain = this.ctx.createGain();
    this.slideGain.gain.value = 0.0;
    slideSrc.connect(this.slideFilter).connect(this.slideGain).connect(this.masterGain);
    slideSrc.start();

    // Water splash
    const splashSrc = this.ctx.createBufferSource();
    splashSrc.buffer = noiseBuffer;
    splashSrc.loop = true;
    this.splashFilter = this.ctx.createBiquadFilter();
    this.splashFilter.type = 'highpass';
    this.splashFilter.frequency.value = 1200;
    this.splashGain = this.ctx.createGain();
    this.splashGain.gain.value = 0.0;
    splashSrc.connect(this.splashFilter).connect(this.splashGain).connect(this.masterGain);
    splashSrc.start();

    this.initialized = true;
    this.startLightMusic();
  }

  createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly pinkish noise
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
    }
    return buffer;
  }

  startLightMusic() {
    if (this.musicInterval) return;
    const chords = [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G
      [220.0, 261.63, 329.63, 440.0], // Am
    ];

    const playChord = () => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const notes = chords[this.chordStep % chords.length];
      this.chordStep++;
      for (const freq of notes) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const filt = this.ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filt.type = 'lowpass';
        filt.frequency.value = 720;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.024, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
        osc.connect(filt).connect(g).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 2.6);
      }
    };

    playChord();
    this.musicInterval = setInterval(playChord, 2600);
  }

  updateContinuous({ active, speedKmh, sliding, grounded, wetDepth }) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1.2, (speedKmh - 35) / 70));

    if (!active) {
      this.windGain.gain.setTargetAtTime(0.02, now, 0.12);
      this.rumbleGain.gain.setTargetAtTime(0, now, 0.08);
      this.slideGain.gain.setTargetAtTime(0, now, 0.06);
      this.splashGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    // Wind scales smoothly with speed
    this.windFilter.frequency.setTargetAtTime(240 + s * 680, now, 0.08);
    this.windGain.gain.setTargetAtTime(0.04 + s * 0.24, now, 0.08);

    // Rumble when wheels are on asphalt
    const rumbleTarget = grounded ? (0.05 + s * 0.18) : 0;
    this.rumbleFilter.frequency.setTargetAtTime(110 + s * 170, now, 0.06);
    this.rumbleGain.gain.setTargetAtTime(rumbleTarget, now, 0.06);

    // Powerslide screech
    const slideTarget = sliding && grounded ? 0.14 + s * 0.08 : 0;
    this.slideFilter.frequency.setTargetAtTime(1550 + s * 950, now, 0.05);
    this.slideGain.gain.setTargetAtTime(slideTarget, now, 0.05);

    // Water spray hiss
    const splashTarget = grounded && wetDepth > 0.05 ? wetDepth * (0.14 + s * 0.12) : 0;
    this.splashGain.gain.setTargetAtTime(splashTarget, now, 0.04);
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.16) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump() {
    this.playTone(130, 260, 0.12, 'triangle', 0.15);
  }

  playLand() {
    this.playTone(110, 48, 0.14, 'sine', 0.22);
  }

  playScore() {
    this.playTone(520, 780, 0.11, 'triangle', 0.11);
  }

  playOvertake() {
    this.playTone(440, 660, 0.12, 'triangle', 0.14);
    setTimeout(() => this.playTone(660, 880, 0.18, 'triangle', 0.14), 90);
  }

  playCrash() {
    this.playTone(140, 38, 0.28, 'sawtooth', 0.2);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.28, 'triangle', 0.15), idx * 105);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }
}
