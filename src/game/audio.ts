class HiluxAudioEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private muted = false;
  private active = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(
        mute || !this.active ? 0 : 0.08,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public initAndStart(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      if (!this.engineOsc && this.ctx) {
        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.value = 46;

        sub.type = 'triangle';
        sub.frequency.value = 23;

        filter.type = 'lowpass';
        filter.frequency.value = 180;
        filter.Q.value = 2.4;

        gain.gain.value = 0;

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        sub.start();

        this.engineOsc = osc;
        this.subOsc = sub;
        this.engineFilter = filter;
        this.engineGain = gain;
      }
      this.active = true;
      this.setMuted(this.muted);
    } catch {
      // AudioContext blocked or unavailable; silently ignore
    }
  }

  public setActive(isPlaying: boolean): void {
    this.active = isPlaying;
    if (this.engineGain && this.ctx) {
      const target = isPlaying && !this.muted ? 0.075 : 0;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public updateEngine(rpmNormalized: number, is4L: boolean, throttle: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.subOsc || !this.engineFilter || !this.engineGain) {
      return;
    }
    if (!this.active || this.muted) return;

    const now = this.ctx.currentTime;
    const baseFreq = 36 + rpmNormalized * (is4L ? 72 : 64);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);

    const cutoff = 140 + rpmNormalized * 420 + (throttle ? 110 : 0);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);

    const vol = 0.05 + rpmNormalized * 0.045 + (throttle ? 0.02 : 0);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  public playFuelPickup(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch {
      // Ignore
    }
  }

  public playToggleClick(high: boolean): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(high ? 440 : 310, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // Ignore
    }
  }

  public playStageComplete(): void {
    if (this.muted || !this.ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime + idx * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.34);
      });
    } catch {
      // Ignore
    }
  }

  public dispose(): void {
    this.active = false;
    try {
      this.engineOsc?.stop();
      this.subOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore
    }
    this.ctx = null;
    this.engineOsc = null;
    this.subOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
  }
}

export const audioEngine = new HiluxAudioEngine();
