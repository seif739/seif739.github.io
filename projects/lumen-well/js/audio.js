export class LumenAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.ambient = null;
    this.harmonic = null;
    this.ambientGain = null;
    this.harmonicGain = null;
    this.rollFilter = null;
    this.rollGain = null;
    this.noiseBuffer = null;
    this.enabled = false;
    this.lastCollision = 0;
    this.lastCurrent = -1;
    this.themeRoot = 54;
  }

  // Building the graph means an audio device handshake and filling a two second
  // noise buffer a sample at a time. Done from the start button it lands on the
  // same frame as the camera leaving the title, so it is done during loading
  // instead: a context may be constructed without a gesture as long as it stays
  // suspended, and the button then only has to resume it.
  prepare() {
    if (this.context) return;
    try {
      this.create();
      this.master.gain.value = 0;
    } catch {
      this.context = null;
    }
  }

  async setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      if (this.master && this.context) this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.05);
      return;
    }
    if (!this.context) this.create();
    if (this.context.state === "suspended") await this.context.resume();
    this.master.gain.setTargetAtTime(0.2, this.context.currentTime, 0.06);
  }

  create() {
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.2;
    this.master.connect(this.context.destination);
    this.ambient = this.context.createOscillator();
    this.harmonic = this.context.createOscillator();
    const filter = this.context.createBiquadFilter();
    this.ambientGain = this.context.createGain();
    this.ambient.type = "sine";
    this.ambient.frequency.value = this.themeRoot;
    this.harmonic.type = "triangle";
    this.harmonic.frequency.value = this.themeRoot * 1.5;
    filter.type = "lowpass";
    filter.frequency.value = 240;
    this.ambientGain.gain.value = 0.025;
    this.ambient.connect(filter).connect(this.ambientGain).connect(this.master);
    this.harmonicGain = this.context.createGain();
    this.harmonicGain.gain.value = 0.007;
    this.harmonic.connect(this.harmonicGain).connect(this.master);
    this.ambient.start();
    this.harmonic.start();

    this.noiseBuffer = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
    const noise = this.noiseBuffer.getChannelData(0);
    for (let index = 0; index < noise.length; index++) noise[index] = Math.random() * 2 - 1;
    const rollingNoise = this.context.createBufferSource();
    this.rollFilter = this.context.createBiquadFilter();
    this.rollGain = this.context.createGain();
    rollingNoise.buffer = this.noiseBuffer;
    rollingNoise.loop = true;
    this.rollFilter.type = "bandpass";
    this.rollFilter.Q.value = 5;
    this.rollGain.gain.value = 0.0001;
    rollingNoise.connect(this.rollFilter).connect(this.rollGain).connect(this.master);
    rollingNoise.start();
  }

  roll(speed) {
    if (!this.enabled || !this.context || !this.ambient) return;
    this.ambient.frequency.setTargetAtTime(this.themeRoot + Math.min(speed, 8) * 5.5, this.context.currentTime, 0.08);
    this.ambientGain.gain.setTargetAtTime(0.018 + Math.min(speed, 8) * 0.002, this.context.currentTime, 0.08);
    this.rollFilter?.frequency.setTargetAtTime(260 + Math.min(speed, 9) * 110, this.context.currentTime, 0.05);
    this.rollGain?.gain.setTargetAtTime(0.0001 + Math.min(speed, 9) * 0.0017, this.context.currentTime, 0.045);
  }

  collide(force, material = "glass") {
    if (!this.enabled || !this.context || force < 0.5) return;
    const now = this.context.currentTime;
    if (now - this.lastCollision < 0.08) return;
    this.lastCollision = now;
    const profiles = {
      glass: { from: 840, to: 390, type: "sine", noise: 1800 },
      metal: { from: 470, to: 170, type: "triangle", noise: 920 },
      stone: { from: 180, to: 74, type: "sine", noise: 340 },
    };
    const profile = profiles[material] || profiles.glass;
    const volume = Math.min(0.115, 0.018 + force * 0.011);
    this.tone(profile.from + Math.min(force, 8) * 22, profile.to, 0.2, profile.type, volume);
    this.noiseBurst(0.055 + Math.min(force, 6) * 0.012, volume * 0.45, profile.noise);
  }

  reset() { this.tone(210, 390, 0.22, "sine", 0.07); }

  // Long downward glide so the drop keeps sounding while the pearl recedes.
  lost() {
    this.tone(this.themeRoot * 7, this.themeRoot * 0.5, 1.7, "sine", 0.055);
    this.noiseBurst(0.4, 0.026, 260);
  }

  disintegrate(reason = "hazard") {
    const bright = reason === "laser";
    this.tone(this.themeRoot * (bright ? 18 : 12), this.themeRoot * 1.25, 0.62, "triangle", 0.07);
    this.noiseBurst(0.34, 0.048, bright ? 3200 : 1900);
    setTimeout(() => this.tone(this.themeRoot * 4, this.themeRoot * 0.75, 0.48, "sine", 0.035), 160);
  }

  laser() {
    this.tone(this.themeRoot * 7, this.themeRoot * 14, 0.16, "sine", 0.025);
    this.noiseBurst(0.1, 0.018, 2800);
  }

  tile() {
    this.noiseBurst(0.28, 0.04, 520);
    this.tone(150, 62, 0.42, "triangle", 0.042);
  }

  prism() {
    this.tone(this.themeRoot * 9, this.themeRoot * 13.5, 0.3, "sine", 0.034);
    setTimeout(() => this.tone(this.themeRoot * 13.5, this.themeRoot * 9, 0.24, "sine", 0.022), 80);
  }

  current(amount) {
    if (!this.enabled || !this.context || !this.harmonicGain) return;
    if (Math.abs(amount - this.lastCurrent) < 0.03) return;
    this.lastCurrent = amount;
    this.harmonicGain.gain.setTargetAtTime(0.007 + Math.min(1, amount) * 0.008, this.context.currentTime, 0.12);
  }

  respawn() {
    [0, 120, 250, 420].forEach((delay, index) => {
      setTimeout(() => {
        const ratio = [1, 1.5, 2, 3][index];
        this.tone(this.themeRoot * 3 * ratio, this.themeRoot * 6 * ratio, 0.5, "sine", 0.03);
      }, delay);
    });
    // Granular chatter under the voxels assembling into the pearl.
    for (let index = 0; index < 7; index += 1) {
      setTimeout(() => this.noiseBurst(0.11, 0.009, 880 + index * 280), 130 + index * 108);
    }
    setTimeout(() => this.tone(this.themeRoot * 6, this.themeRoot * 12, 0.62, "triangle", 0.038), 960);
  }

  // A chord that arrives under the title and resolves on the beat the wordmark
  // lands, with the last voice still ringing as the button appears.
  swell() {
    const root = this.themeRoot * 4;
    [[0, 1, 1.9], [260, 1.5, 1.7], [620, 2, 1.5], [1180, 3, 1.3]].forEach(([delay, ratio, duration], index) => {
      setTimeout(() => {
        this.tone(root * ratio * 0.5, root * ratio, duration, index === 3 ? "triangle" : "sine", 0.03 + index * 0.004);
      }, delay);
    });
    setTimeout(() => this.noiseBurst(0.9, 0.012, 420), 560);
  }

  gate(open) {
    const root = this.themeRoot * 6;
    if (open) this.tone(root, root * 1.5, 0.34, "sine", 0.03);
    else this.tone(root * 1.5, root * 0.75, 0.24, "triangle", 0.026);
  }

  solved() {
    [0, 140, 290, 510].forEach((delay, index) => {
      const ratios = [1, 1.25, 1.5, 2];
      setTimeout(() => this.tone(this.themeRoot * 4 * ratios[index], this.themeRoot * 8 * ratios[index], 0.72, index === 3 ? "triangle" : "sine", 0.068), delay);
    });
  }

  setTheme(index = 0) {
    const roots = [54, 58.27, 48.99, 51.91, 61.74, 46.25, 65.41];
    this.themeRoot = roots[index] || roots[0];
    if (!this.context) return;
    this.ambient?.frequency.setTargetAtTime(this.themeRoot, this.context.currentTime, 0.8);
    this.harmonic?.frequency.setTargetAtTime(this.themeRoot * 1.5, this.context.currentTime, 0.8);
  }

  noiseBurst(duration, volume, frequency) {
    if (!this.enabled || !this.context || !this.noiseBuffer || !this.master) return;
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 2.8;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  tone(from, to, duration, type, volume) {
    if (!this.enabled || !this.context || !this.master) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  setPaused(paused) {
    if (this.master && this.context && this.enabled) {
      this.master.gain.setTargetAtTime(paused ? 0.012 : 0.2, this.context.currentTime, 0.08);
    }
  }

  dispose() {
    try { this.ambient?.stop(); } catch {}
    try { this.harmonic?.stop(); } catch {}
    this.context?.close();
  }
}
