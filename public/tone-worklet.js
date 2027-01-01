class ToneProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
    this.at = 0;
    this.frequency = 650;
    this.auto = true;
    this.noise = 0.0001;
    this.lastPitch = 0;
    this.sensitivity = 2;
    this.threshold = 0.002;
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
    this.window ??= Float32Array.from(
      { length: size },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)),
    );
    while (this.buffer.length >= size) {
      const frame = this.buffer.slice(0, size);
      const hop = Math.round(size / 2);
      this.buffer.splice(0, hop);
      this.at += hop / sampleRate;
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
      // A sinusoid has peak/RMS near sqrt(2). Speech usually spreads its
      // energy across harmonics or moves between bins during a mark.
      const quality = peak / Math.max(rms, 0.00001);
      // Interpolate the Hann-windowed peak. A single Goertzel bin also
      // responds to nearby pitches, even when tuning manually.
      if (quality >= 1.22) {
        const weighted = frame.map((x, i) => x * this.window[i]);
        const left = this.goertzel(weighted, best - 25);
        const center = this.goertzel(weighted, best);
        const right = this.goertzel(weighted, best + 25);
        const curvature = 2 * center - left - right;
        if (curvature > 0) best += (12.5 * (right - left)) / curvature;
      }
      const steady = Math.abs(best - this.lastPitch) <= 12;
      const tonal = quality >= 1.22;
      const floor = Math.max(this.noise, this.threshold);
      // Give a clean carrier additional gain without amplifying broadband noise.
      const gain = 8;
      const candidate =
        (this.auto || Math.abs(best - this.frequency) <= 12) &&
        tonal &&
        peak * gain > floor * this.sensitivity;
      const active = candidate && steady;
      this.lastPitch = candidate ? best : 0;
      // Don't train the noise estimator on the carrier or loud speech peaks.
      if (!tonal) {
        const background = Math.min(peak, 3 * Math.max(this.noise, 0.0001));
        this.noise +=
          (background - this.noise) * (background < this.noise ? 0.15 : 0.015);
      }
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
