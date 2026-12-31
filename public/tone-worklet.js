class ToneProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
    this.at = 0;
    this.frequency = 650;
    this.auto = true;
    this.noise = 0.001;
    this.sensitivity = 2;
    this.threshold = 0.008;
    this.port.onmessage = (e) => {
      Object.assign(this, e.data);
    };
  }
  goertzel(samples, f) {
    let q0 = 0,
      q1 = 0,
      q2 = 0,
      co = 2 * Math.cos((2 * Math.PI * f) / sampleRate);
    for (let i = 0; i < samples.length; i++) {
      q0 = samples[i] + co * q1 - q2;
      q2 = q1;
      q1 = q0;
    }
    return (
      (Math.sqrt(Math.max(0, q1 * q1 + q2 * q2 - co * q1 * q2)) /
        samples.length) *
      2
    );
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) this.buffer.push(input[i]);
    const size = Math.round(sampleRate * 0.012);
    while (this.buffer.length >= size) {
      const frame = this.buffer.splice(0, size);
      this.at += size / sampleRate;
      let best = this.frequency,
        peak = 0;
      if (this.auto) {
        for (let f = 200; f <= 2000; f += 25) {
          const v = this.goertzel(frame, f);
          if (v > peak) {
            peak = v;
            best = f;
          }
        }
      } else peak = this.goertzel(frame, best);
      const rms = Math.sqrt(
        frame.reduce((a, x) => a + x * x, 0) / frame.length,
      );
      const floor = Math.max(this.noise, this.threshold);
      const quality = peak / Math.max(rms, 0.0001);
      const active = peak > floor * this.sensitivity && quality > 0.43;
      if (!active) this.noise = this.noise * 0.985 + peak * 0.015;
      this.port.postMessage({
        at: this.at,
        frequency: best,
        strength: peak,
        noise: this.noise,
        active,
        quality,
        rms,
        waveform: Array.from(
          { length: 32 },
          (_, i) => frame[Math.floor((i * frame.length) / 32)] || 0,
        ),
      });
    }
    return true;
  }
}
registerProcessor("morse-tone", ToneProcessor);
