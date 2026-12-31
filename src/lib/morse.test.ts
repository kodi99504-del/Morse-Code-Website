import { describe, it, expect } from "vitest";
import { TimingDecoder, alignText, MORSE, unitMs } from "./morse";
function transmit(
  text: string,
  wpm: number,
  variation = 0,
  initialWpm = wpm,
  auto = false,
) {
  const decoder = new TimingDecoder(initialWpm, 0.35, 1, auto);
  let actual = "";
  decoder.onEvent = (e) => {
    if (e.kind === "character" || e.kind === "space") actual += e.value;
  };
  const unit = unitMs(wpm),
    step = 8;
  let t = 50;
  for (const char of text) {
    if (char === " ") {
      t += 4 * unit;
      continue;
    }
    for (const symbol of MORSE[char]) {
      const duration = unit * (symbol === "." ? 1 : 3) * (1 + variation);
      for (let x = 0; x < duration; x += step) decoder.feed(true, t + x);
      t += duration;
      for (let x = 0; x < unit; x += step) decoder.feed(false, t + x);
      t += unit;
    }
    for (let x = 0; x < 2 * unit; x += step) decoder.feed(false, t + x);
    t += 2 * unit;
  }
  decoder.flush(t + 8 * unit);
  return actual.trim();
}
describe("timing decoder", () => {
  for (const wpm of [15, 20, 25, 27, 35])
    it(`decodes words at ${wpm} WPM`, () =>
      expect(transmit("TEST SOS", wpm)).toBe("TEST SOS"));
  it("adapts speed when auto WPM is enabled", () => {
    expect(transmit("SOS", 35, 0, 20, true)).toBe("SOS");
    expect(transmit("TEST", 15, 0, 20, true)).toBe("TEST");
  });
  it("tolerates manual timing variation", () =>
    expect(transmit("HELLO", 20, 0.17)).toBe("HELLO"));
});
describe("alignment", () => {
  it("recovers after missing character", () => {
    const result = alignText("THE CAT", "THE AT");
    expect(result.missing).toBe(1);
    expect(result.items.at(-1)?.kind).toBe("correct");
  });
  it("counts extra characters separately", () =>
    expect(alignText("CAT", "CAAT").extra).toBe(1));
});
