const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Opt-in procedural earthquake audio. The AudioContext is never created until
 * setEnabled(true) is called from a user gesture.
 */
export class Sonifier {
  constructor() {
    this.context = null;
    this.master = null;
    this.compressor = null;
    this.enabled = false;
    this.volume = 0.55;
    this.activeVoices = 0;
    this.maxVoices = 10;
    this.lastCueAt = 0;
  }

  async setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      if (this.context?.state === "running") await this.context.suspend();
      return false;
    }

    this.#ensureContext();
    if (this.context.state !== "running") await this.context.resume();
    return this.context.state === "running";
  }

  setVolume(volume) {
    this.volume = clamp(Number(volume), 0, 1);
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.025);
    }
  }

  playEvent(quake, { preview = false, emphasis = 1 } = {}) {
    if (!this.enabled || !this.context || this.context.state !== "running" || !quake) return;
    const nowMs = performance.now();
    if (!preview && nowMs - this.lastCueAt < 70) return;
    if (this.activeVoices >= this.maxVoices) return;
    this.lastCueAt = nowMs;

    const ctx = this.context;
    const now = ctx.currentTime;
    const magnitude = clamp(Number(quake.mag) || 0, 0, 9.5);
    const depth = clamp(Number(quake.depth) || 0, 0, 700);
    const duration = clamp(0.18 + magnitude * 0.085, 0.22, 1.05);
    const fundamental = 190 - depth * 0.17 + magnitude * 3;
    const peak = clamp((0.018 + Math.pow(magnitude / 9.5, 2) * 0.2) * emphasis, 0.012, 0.25);

    const voice = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const pan = ctx.createStereoPanner();
    voice.gain.setValueAtTime(0.0001, now);
    voice.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    voice.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(clamp(3100 - depth * 3.6, 420, 3100), now);
    filter.Q.value = 1.2;
    pan.pan.value = clamp((Number(quake.lon) || 0) / 180, -0.82, 0.82);
    voice.connect(filter).connect(pan).connect(this.compressor);

    const body = ctx.createOscillator();
    body.type = Math.abs(Number(quake.lat) || 0) > 45 ? "triangle" : "sine";
    body.frequency.setValueAtTime(Math.max(48, fundamental), now);
    body.frequency.exponentialRampToValueAtTime(Math.max(38, fundamental * 0.68), now + duration);
    body.connect(voice);
    body.start(now);
    body.stop(now + duration + 0.03);

    if (magnitude >= 4.5) {
      const subGain = ctx.createGain();
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.value = clamp(28 + magnitude * 3.1, 32, 58);
      subGain.gain.value = clamp((magnitude - 4) * 0.028, 0.012, 0.13);
      sub.connect(subGain).connect(voice);
      sub.start(now);
      sub.stop(now + duration * 0.8);
    }

    this.activeVoices += 1;
    body.addEventListener("ended", () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      voice.disconnect();
    }, { once: true });
  }

  playSequence(sequence) {
    if (!sequence?.members?.length) return;
    const cues = [...sequence.members]
      .sort((a, b) => b.mag - a.mag)
      .slice(0, 4)
      .reverse();
    cues.forEach((quake, index) => {
      setTimeout(() => this.playEvent(quake, {
        preview: true,
        emphasis: index === cues.length - 1 ? 1.2 : 0.65,
      }), index * 115);
    });
  }

  timelineCrossed(events, { preview = false } = {}) {
    if (!events?.length) return;
    if (preview) {
      const strongest = events.reduce((best, event) => event.mag > best.mag ? event : best);
      this.playEvent(strongest, { preview: true, emphasis: 0.7 });
      return;
    }
    [...events]
      .sort((a, b) => b.mag - a.mag)
      .slice(0, 5)
      .reverse()
      .forEach((quake, index) => {
        setTimeout(() => this.playEvent(quake), index * 85);
      });
  }

  async suspend() {
    if (this.context?.state === "running") await this.context.suspend();
  }

  #ensureContext() {
    if (this.context) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Web Audio is not supported");
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.compressor = this.context.createDynamicsCompressor();
    this.master.gain.value = this.volume;
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.16;
    this.compressor.connect(this.master).connect(this.context.destination);
  }
}
