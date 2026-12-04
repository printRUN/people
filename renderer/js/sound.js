/**
 * A tiny, asset-free sound palette. Everything is synthesized with a handful of
 * sine/triangle tones, kept quiet enough to sit under a conversation.
 */
export class Soundscape {
  constructor(enabled = true) {
    this.enabled = Boolean(enabled);
    this.context = null;
    this.master = null;
    this.lastPlayedAt = 0;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.055 : 0, this.context.currentTime, 0.05);
    }
  }

  _ensure() {
    if (!this.enabled) return null;
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return this.context;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.055;
      this.master.connect(this.context.destination);
      return this.context;
    } catch {
      return null;
    }
  }

  _tone(frequency, start, duration, options = {}) {
    const ctx = this.context;
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    oscillator.type = options.type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (options.glide) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(40, options.glide),
        start + duration * 0.9,
      );
    }
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(options.filter || 2600, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(options.volume || 0.5, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  play(name = 'tap') {
    if (!this.enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastPlayedAt < 40) return;
    this.lastPlayedAt = nowMs;
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    switch (name) {
      case 'pet':
        this._tone(523.25, t, 0.18, { volume: 0.22, type: 'sine', glide: 659.25 });
        this._tone(783.99, t + 0.08, 0.2, { volume: 0.12 });
        break;
      case 'send':
        this._tone(392, t, 0.12, { volume: 0.24, type: 'triangle', filter: 1400 });
        break;
      case 'receive':
        this._tone(329.63, t, 0.22, { volume: 0.2, type: 'sine' });
        this._tone(440, t + 0.09, 0.28, { volume: 0.12 });
        break;
      case 'open':
        this._tone(440, t, 0.16, { volume: 0.16, glide: 587.33, type: 'sine' });
        break;
      case 'close':
        this._tone(349.23, t, 0.16, { volume: 0.12, glide: 261.63, type: 'sine' });
        break;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
          this._tone(frequency, t + index * 0.09, 0.45, {
            volume: 0.16,
            type: 'sine',
          });
        });
        break;
      case 'warm':
        this._tone(261.63, t, 0.6, { volume: 0.12, type: 'triangle', filter: 900 });
        this._tone(392, t + 0.08, 0.7, { volume: 0.08 });
        break;
      default:
        this._tone(440, t, 0.1, { volume: 0.12, type: 'sine' });
    }
  }
}
