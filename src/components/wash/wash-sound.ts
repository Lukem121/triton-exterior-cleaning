/** Pressure hiss and a ding, made on the spot. Only created once the visitor turns sound on. */
export class WashSound {
  private ctx = new AudioContext();
  private master = this.ctx.createGain();
  private hiss = this.ctx.createGain();
  private tone = this.ctx.createBiquadFilter();
  private rumble = this.ctx.createGain();

  constructor() {
    const { ctx } = this;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    this.tone.type = "bandpass"; this.tone.frequency.value = 3200; this.tone.Q.value = 0.5;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass"; low.frequency.value = 210;
    this.hiss.gain.value = 0; this.rumble.gain.value = 0;
    noise.connect(this.tone).connect(this.hiss).connect(this.master);
    noise.connect(low).connect(this.rumble).connect(this.master);
    this.master.connect(ctx.destination);
    noise.start();
    void ctx.resume();
  }

  setOn(on: boolean) {
    this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.03);
    if (on) void this.ctx.resume();
  }

  /** `speed` 0 to 1: moving faster brightens the hiss. */
  spray(on: boolean, speed: number) {
    const now = this.ctx.currentTime;
    this.hiss.gain.setTargetAtTime(on ? 0.075 + speed * 0.05 : 0, now, on ? 0.03 : 0.07);
    this.rumble.gain.setTargetAtTime(on ? 0.12 : 0, now, 0.06);
    this.tone.frequency.setTargetAtTime(2500 + speed * 2600, now, 0.06);
  }

  ding() {
    const start = this.ctx.currentTime + 0.02;
    [[1046.5, 0], [1568, 0.11], [2093, 0.22]].forEach(([freq, delay]) => {
      [[1, 0.13], [2.76, 0.025]].forEach(([ratio, level]) => {
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain(), at = start + delay;
        osc.frequency.value = freq * ratio;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(level, at + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.3 / ratio);
        osc.connect(gain).connect(this.master);
        osc.start(at); osc.stop(at + 1.4);
      });
    });
  }

  dispose() { void this.ctx.close(); }
}
