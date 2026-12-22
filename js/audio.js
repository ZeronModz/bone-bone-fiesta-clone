// Procedural Web Audio soundtrack + sound effects for the fan clone.
// No audio files are shipped: every sound is synthesised in the browser.

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function clampVol(v) {
  return Math.max(0, Math.min(1, v));
}

export class FiestaAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.entered = false;
    this.lastMode = 'base';
    this.musicTimer = null;
    this.musicStep = 0;
    this.nextNoteTime = 0;
    this.currentMode = null;
  }

  init() {
    if (this.ctx) return true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.62;
      this.sfxGain.connect(this.master);

      // 1 second of white noise reused by all noise-based effects.
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
      return true;
    } catch (err) {
      this.ctx = null;
      return false;
    }
  }

  async unlock() {
    if (!this.init()) return false;
    this.entered = true;
    try {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
    } catch (err) { /* ignore */ }
    return this.ctx.state === 'running';
  }

  setSfx(enabled) {
    this.sfxEnabled = !!enabled;
    if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(enabled ? 0.62 : 0, this.ctx.currentTime, 0.03);
  }

  setMusic(enabled) {
    this.musicEnabled = !!enabled;
    if (!enabled) {
      this._stopScheduler();
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    } else if (this.entered) {
      this.startMusic(this.lastMode);
    }
  }

  // ---------- music ----------

  startMusic(mode = 'base') {
    this.lastMode = mode;
    if (!this.ctx || !this.musicEnabled || !this.entered) return;
    if (this.currentMode === mode && this.musicTimer) return;
    this._stopScheduler();
    this.currentMode = mode;
    this.musicStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.exponentialRampToValueAtTime(mode === 'free' ? 0.26 : 0.2, now + 0.5);
    this.musicTimer = setInterval(() => this._schedule(), 55);
    this._schedule();
  }

  stopMusic() {
    this._stopScheduler();
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    }
  }

  _stopScheduler() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.currentMode = null;
  }

  _schedule() {
    if (!this.ctx || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    while (this.nextNoteTime < now + 0.16) {
      this._scheduleStep(this.musicStep, this.nextNoteTime, this.lastMode === 'free');
      const bpm = this.lastMode === 'free' ? 132 : 116;
      this.nextNoteTime += 60 / bpm / 2; // eighth notes
      this.musicStep = (this.musicStep + 1) % 32;
    }
  }

  _scheduleStep(step, t, bright) {
    const transpose = bright ? 2 : 0;
    const chords = [
      [62, 65, 69],
      [58, 62, 65],
      [57, 60, 65],
      [55, 60, 64],
    ];
    const bassNotes = [50, 46, 41, 48];
    const bar = Math.floor(step / 8) % 4;
    const s = step % 8;
    const chord = chords[bar].map((n) => n + transpose);
    const bass = bassNotes[bar] + transpose;
    const arpIdx = [0, 1, 2, 1, 0, 2, 1, 2][s];

    // Bass pulse
    if (s === 0 || s === 4) this._musicPluck(midi(bass), t, 0.23, 0.14, 'triangle');
    if (bright && s === 6) this._musicPluck(midi(bass + 7), t, 0.14, 0.07, 'triangle');

    // Nylon-guitar style arpeggio
    const arpNote = chord[arpIdx % chord.length] + 12;
    this._musicPluck(midi(arpNote), t, 0.2, 0.075, 'triangle');
    if (bright) this._musicPluck(midi(arpNote + 12), t + 0.012, 0.16, 0.022, 'sine');

    // Soft chord strum at the start of every half bar
    if (s === 0 || s === 4) {
      chord.forEach((n, i) => this._musicPluck(midi(n), t + i * 0.012, 0.42, 0.045, 'sawtooth', 1300));
    }

    // Mariachi-ish trumpet lead (more present in free games)
    const leadPattern = bright
      ? [null, chord[2] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 12, null, chord[1] + 12, chord[2] + 12]
      : [null, null, null, chord[2] + 12, null, null, chord[1] + 12, null];
    const lead = leadPattern[s];
    if (lead !== null && lead !== undefined) {
      const vol = bright ? 0.045 : 0.022;
      this._musicPluck(midi(lead), t, 0.18, vol, 'sawtooth', 1900, 0.03);
    }

    // Percussion: shakers on off-beats, tiny clap on 2 & 6 in free mode
    if (s % 2 === 1) this._musicNoise(t, 0.045, bright ? 0.03 : 0.02, 6200, 'highpass');
    if (bright && (s === 2 || s === 6)) this._musicNoise(t, 0.07, 0.055, 1800, 'bandpass', 0.9);
    if (!bright && (s === 2 || s === 6)) this._musicNoise(t, 0.04, 0.018, 4000, 'bandpass', 1.4);
  }

  _musicPluck(freq, time, dur, vol, type = 'triangle', cutoff = 0, attack = 0.006) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    let node = osc;
    if (cutoff) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(cutoff, time);
      osc.connect(f);
      node = f;
    }
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(attack + 0.03, dur));
    node.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  _musicNoise(time, dur, vol, freq, type = 'bandpass', q = 1) {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, time);
    f.Q.setValueAtTime(q, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(f); f.connect(g); g.connect(this.musicGain);
    src.start(time, Math.random() * 0.5);
    src.stop(time + dur + 0.03);
  }

  // ---------- sfx primitives ----------

  _tone(freq, when, dur, { type = 'sine', vol = 0.12, endFreq = null, attack = 0.006, dest = null } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, clampVol(vol)), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, dur));
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.06);
  }

  _noise(when, dur, { vol = 0.12, freq = 1200, q = 1, type = 'bandpass', endFreq = null, dest = null } = {}) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    f.Q.setValueAtTime(q, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, clampVol(vol)), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfxGain);
    src.start(t, Math.random() * 0.6);
    src.stop(t + dur + 0.05);
  }

  _notes(notes, when = 0, { type = 'triangle', vol = 0.12, overlap = 0.08, dest = null } = {}) {
    notes.forEach(([freq, offset, dur, v]) => {
      this._tone(freq, when + offset, dur, {
        type, vol: (v === undefined ? vol : v), dest, attack: 0.008,
      });
    });
  }

  // ---------- named sound effects ----------

  sfx(name, opts = {}) {
    if (!this.ctx || !this.sfxEnabled) return;
    const o = opts || {};
    switch (name) {
      case 'click':
        this._tone(660, 0, 0.06, { type: 'sine', vol: 0.12, endFreq: 880 });
        this._noise(0, 0.03, { vol: 0.05, freq: 4000, type: 'highpass' });
        break;
      case 'clickSoft':
        this._tone(520, 0, 0.05, { type: 'sine', vol: 0.07 });
        break;
      case 'deny':
        this._notes([[220, 0, 0.14, 0.12], [170, 0.11, 0.2, 0.12]], 0, { type: 'sawtooth' });
        break;
      case 'start':
        this._notes([[392, 0, 0.2, 0.12], [523.25, 0.08, 0.22, 0.12], [659.25, 0.16, 0.26, 0.12], [783.99, 0.25, 0.5, 0.13]], 0, { type: 'triangle' });
        this._noise(0.24, 0.36, { vol: 0.06, freq: 7500, type: 'highpass' });
        break;
      case 'spinStart': {
        const dur = o.duration || 1.0;
        this._noise(0, 0.35, { vol: 0.07, freq: 500, endFreq: 2400, type: 'bandpass', q: 0.8 });
        const ticks = 8;
        for (let i = 0; i < ticks; i += 1) {
          const t = 0.02 + (i / ticks) * dur * 0.82;
          this._noise(t, 0.025, { vol: 0.055, freq: 2300 + i * 110, q: 2, type: 'bandpass' });
          this._tone(420 + i * 38, t, 0.035, { type: 'square', vol: 0.022 });
        }
        break;
      }
      case 'reelStop': {
        const pitch = 1 + (o.index || 0) * 0.06;
        this._tone(150 * pitch, 0, 0.12, { type: 'sine', vol: 0.22, endFreq: 70 * pitch });
        this._noise(0, 0.05, { vol: 0.12, freq: 1500 * pitch, q: 1.2 });
        this._tone(320 * pitch, 0, 0.04, { type: 'square', vol: 0.04 });
        break;
      }
      case 'drop':
        this._tone(420, 0, 0.16, { type: 'sine', vol: 0.11, endFreq: 170 });
        this._noise(0.02, 0.09, { vol: 0.045, freq: 1200, endFreq: 400 });
        break;
      case 'lineWin':
        this._notes([[784, 0, 0.16, 0.1], [987.77, 0.06, 0.16, 0.09], [1174.66, 0.12, 0.26, 0.1]], 0, { type: 'triangle' });
        this._noise(0.12, 0.22, { vol: 0.04, freq: 8500, type: 'highpass' });
        break;
      case 'coin':
        this._tone(1318.5, 0, 0.18, { type: 'sine', vol: 0.1 });
        this._tone(1760, 0.07, 0.28, { type: 'sine', vol: 0.09 });
        break;
      case 'wild':
        this._notes([[880, 0, 0.18, 0.09], [1174.66, 0.07, 0.2, 0.09], [1567.98, 0.14, 0.34, 0.1]], 0, { type: 'triangle' });
        this._noise(0.02, 0.35, { vol: 0.035, freq: 9000, type: 'highpass' });
        break;
      case 'skull':
        this._tone(140, 0, 0.22, { type: 'sawtooth', vol: 0.11, endFreq: 70 });
        this._noise(0, 0.24, { vol: 0.08, freq: 600, endFreq: 200 });
        this._notes([[659.25, 0.08, 0.16, 0.08], [987.77, 0.16, 0.28, 0.09]], 0, { type: 'triangle' });
        break;
      case 'blueSkull':
        this._tone(300, 0, 0.3, { type: 'sine', vol: 0.12, endFreq: 900 });
        this._notes([[880, 0.16, 0.18, 0.1], [1174.66, 0.24, 0.24, 0.1], [1567.98, 0.32, 0.34, 0.1]], 0, { type: 'triangle' });
        break;
      case 'greenSkull':
        this._notes([[523.25, 0, 0.14, 0.1], [659.25, 0.08, 0.14, 0.1], [783.99, 0.16, 0.14, 0.1], [1046.5, 0.24, 0.34, 0.11]], 0, { type: 'triangle' });
        this._noise(0.2, 0.3, { vol: 0.04, freq: 8000, type: 'highpass' });
        break;
      case 'upgrade':
        this._tone(520, 0, 0.3, { type: 'sine', vol: 0.1, endFreq: 1300 });
        this._notes([[659.25, 0.12, 0.14, 0.08], [987.77, 0.2, 0.18, 0.08], [1318.5, 0.28, 0.32, 0.09]], 0, { type: 'triangle' });
        break;
      case 'multiplier':
        this._notes([[659.25, 0, 0.16, 0.1], [783.99, 0.07, 0.16, 0.1], [987.77, 0.14, 0.16, 0.1], [1318.5, 0.21, 0.22, 0.11], [1567.98, 0.28, 0.44, 0.11]], 0, { type: 'triangle' });
        this._noise(0.2, 0.5, { vol: 0.05, freq: 9000, type: 'highpass' });
        break;
      case 'scatter':
        for (let i = 0; i < 3; i += 1) {
          this._tone(660, i * 0.17, 0.14, { type: 'square', vol: 0.07 });
          this._tone(880, i * 0.17 + 0.08, 0.14, { type: 'square', vol: 0.07 });
        }
        this._noise(0, 0.5, { vol: 0.04, freq: 7500, type: 'highpass' });
        break;
      case 'freeStart':
        this._notes([
          [392, 0, 0.22, 0.13], [523.25, 0.12, 0.22, 0.13], [659.25, 0.24, 0.22, 0.13], [783.99, 0.36, 0.36, 0.14],
          [659.25, 0.56, 0.2, 0.1], [783.99, 0.66, 0.2, 0.1], [1046.5, 0.76, 0.22, 0.12], [1318.5, 0.88, 0.7, 0.14],
        ], 0, { type: 'sawtooth', vol: 0.1 });
        this._notes([[523.25, 0.36, 0.5, 0.09], [783.99, 0.36, 0.5, 0.08], [1046.5, 0.88, 0.7, 0.08]], 0, { type: 'triangle' });
        this._noise(0.86, 0.7, { vol: 0.06, freq: 8200, type: 'highpass' });
        break;
      case 'freeEnd':
        this._notes([[523.25, 0, 0.24, 0.11], [659.25, 0.1, 0.24, 0.11], [783.99, 0.2, 0.26, 0.11], [1046.5, 0.32, 0.8, 0.13]], 0, { type: 'triangle' });
        this._notes([[261.63, 0.32, 0.8, 0.07], [392, 0.32, 0.8, 0.06]], 0, { type: 'sawtooth' });
        break;
      case 'retrigger':
        this._notes([[783.99, 0, 0.14, 0.11], [987.77, 0.07, 0.14, 0.11], [1174.66, 0.14, 0.14, 0.11], [1567.98, 0.21, 0.42, 0.12]], 0, { type: 'triangle' });
        this._noise(0.16, 0.3, { vol: 0.05, freq: 9000, type: 'highpass' });
        break;
      case 'bigwin': {
        const tier = o.tier || 'BIG WIN';
        const base = tier === 'MAX WIN' ? 1.12 : tier === 'MEGA WIN' ? 1.06 : tier === 'SUPER WIN' ? 1.03 : 1.0;
        const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 1046.5, 1318.5, 1567.98, 2093];
        seq.forEach((f, i) => {
          this._tone(f * base, i * 0.105, 0.32, { type: 'sawtooth', vol: 0.1 });
          this._tone(f * base, i * 0.105, 0.34, { type: 'triangle', vol: 0.09 });
        });
        [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
          this._tone(f * base, 1.1, 1.1, { type: 'sawtooth', vol: 0.075 });
          this._tone(f * base, 1.1, 1.1, { type: 'triangle', vol: 0.075 });
        });
        for (let i = 0; i < 6; i += 1) this._tone(2093 + i * 130, 0.5 + i * 0.14, 0.22, { type: 'sine', vol: 0.045 });
        this._noise(0.35, 1.5, { vol: 0.045, freq: 8500, type: 'highpass' });
        break;
      }
      case 'buy':
        this._tone(1318.5, 0, 0.14, { type: 'sine', vol: 0.11 });
        this._tone(1760, 0.07, 0.14, { type: 'sine', vol: 0.1 });
        this._tone(2093, 0.14, 0.32, { type: 'sine', vol: 0.1 });
        this._noise(0.02, 0.25, { vol: 0.04, freq: 8000, type: 'highpass' });
        break;
      case 'transition':
        this._tone(180, 0, 0.55, { type: 'sawtooth', vol: 0.07, endFreq: 520 });
        this._noise(0, 0.6, { vol: 0.07, freq: 400, endFreq: 3200, q: 0.8 });
        break;
      case 'tick':
        this._noise(0, 0.02, { vol: 0.035, freq: 3600, q: 2.5 });
        break;
      case 'result':
        this._notes([[1046.5, 0, 0.28, 0.1], [1318.5, 0.1, 0.28, 0.1], [1567.98, 0.2, 0.28, 0.1], [2093, 0.3, 0.6, 0.1]], 0, { type: 'triangle' });
        break;
      case 'whoosh':
        this._noise(0, 0.32, { vol: 0.07, freq: 320, endFreq: 2600, q: 0.8 });
        break;
      default:
        this._tone(600, 0, 0.06, { type: 'sine', vol: 0.08 });
    }
  }
}

export const audio = new FiestaAudio();
