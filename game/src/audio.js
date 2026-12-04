// Synthesised sound: every beep, ping and chime is a WebAudio oscillator, no audio
// files at all. Everything is guarded, so a browser without audio still plays fine.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustOsc = null;
    this.thrustGain = null;
  }

  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch (e) { /* audio unavailable: the game stays silent */ }
  }

  tone(freq, dur, type, gainValue, when) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + (when || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(gainValue || 0.1, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) { /* ignore */ }
  }

  blip() { this.tone(880, 0.08, 'sine', 0.08); }
  scanPing() {
    this.tone(1200, 0.12, 'sine', 0.09);
    this.tone(1800, 0.18, 'sine', 0.07, 0.09);
  }
  discoveryChime() {
    this.tone(523, 0.16, 'triangle', 0.12);
    this.tone(659, 0.16, 'triangle', 0.12, 0.11);
    this.tone(784, 0.3, 'triangle', 0.14, 0.22);
  }
  dockClunk() {
    this.tone(140, 0.18, 'square', 0.1);
    this.tone(90, 0.22, 'sine', 0.12, 0.05);
  }
  alarm() { this.tone(220, 0.25, 'sawtooth', 0.06); }

  setThrust(on) {
    if (!this.ctx || this.muted) {
      this.stopThrust();
      return;
    }
    try {
      if (on && !this.thrustOsc) {
        this.thrustOsc = this.ctx.createOscillator();
        this.thrustGain = this.ctx.createGain();
        this.thrustOsc.type = 'sawtooth';
        this.thrustOsc.frequency.setValueAtTime(52, this.ctx.currentTime);
        this.thrustGain.gain.setValueAtTime(0.035, this.ctx.currentTime);
        this.thrustOsc.connect(this.thrustGain);
        this.thrustGain.connect(this.ctx.destination);
        this.thrustOsc.start();
      } else if (!on && this.thrustOsc) {
        this.stopThrust();
      }
    } catch (e) { /* ignore */ }
  }

  stopThrust() {
    try {
      if (this.thrustOsc) {
        this.thrustOsc.stop();
        this.thrustOsc.disconnect();
        this.thrustGain.disconnect();
        this.thrustOsc = null;
        this.thrustGain = null;
      }
    } catch (e) { /* ignore */ }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopThrust();
    return this.muted;
  }
}
