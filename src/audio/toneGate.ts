import { TimingDecoder, type Measurement } from "../lib/morse";

// Confirm both edges before changing the Morse clock. A rejected click
// must never restart the silence used to separate letters and words.
export class ToneGate {
  private down = false;
  private edge?: number;
  private pitch = 0;
  private level = 0;
  private lastTone = -Infinity;
  private candidate = 0;
  private lastCandidate = -Infinity;
  private evidence = 0;

  get lockedHz() {
    return this.pitch;
  }

  feed(frame: Measurement, decoder: TimingDecoder) {
    const at = frame.at * 1000;
    const unit = 1200 / decoder.wpm;
    const elapsed = at - this.lastTone;
    const locked = this.pitch !== 0;
    const samePitch = Math.abs(frame.frequency - this.pitch) <= 12;
    // Let room echoes decay below the re-key threshold. Allow gradual
    // volume changes without retuning during pauses.
    // A fixed-volume keyer should return close to its previous peak
    // between elements. Relax the threshold after a character pause.
    const relativeFloor = this.down ? 0.54 : elapsed < 2.1 * unit ? 0.58 : 0.42;
    const minLevel =
      this.level * relativeFloor * Math.exp(-Math.max(0, elapsed - unit) / 850);
    const tone =
      frame.active && (!locked || (samePitch && frame.strength >= minLevel));

    // A dip can start before the first edge has even been confirmed.
    // Retain the onset and give a short interruption at most half credit.
    if (
      !tone &&
      !this.down &&
      this.edge !== undefined &&
      at - this.lastCandidate <= Math.min(36, unit * 0.6)
    )
      return false;
    if (tone === this.down) {
      this.edge = undefined;
    } else {
      if (
        this.edge === undefined ||
        (tone && Math.abs(frame.frequency - this.candidate) > 12)
      ) {
        this.edge = at;
        this.candidate = frame.frequency;
        this.evidence = 0;
      } else if (tone) {
        this.evidence += Math.min(6, at - this.lastCandidate);
      }
      if (tone) this.lastCandidate = at;
      // The worklet reports overlapping windows every 6 ms. Scale the
      // confirmation time to key speed, accounting for window edges.
      const confirm = tone
        ? Math.max(5, Math.min(42, unit * 0.6 - 12))
        : Math.min(36, unit * 0.55);
      const span = at - this.edge;
      const supported = tone
        ? Math.min(
            span,
            this.evidence + Math.min(12, (span - this.evidence) * 0.5),
          )
        : span;
      if (supported + 0.01 < confirm) return this.down;
      this.down = tone;
      decoder.feed(tone, this.edge);
      this.edge = undefined;
      if (tone) {
        if (!locked) this.pitch = frame.frequency;
        this.level = frame.strength;
      }
    }
    if (tone) {
      this.lastTone = at;
      this.level = Math.max(this.level * 0.997, frame.strength);
    }
    decoder.feed(this.down, at);
    return this.down;
  }
}
