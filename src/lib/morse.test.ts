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

it("cues full letter and word gaps independently of early recognition", () => {
  const d = new TimingDecoder(20);
  const cues: string[] = [];
  d.onCue = (c) => cues.push(c);
  d.feed(true, 10);
  d.feed(false, 70);
  d.feed(false, 249);
  expect(cues).toEqual(["sending", "waiting"]);
  d.feed(false, 250);
  d.feed(false, 489);
  expect(cues.at(-1)).toBe("letter");
  d.feed(false, 490);
  expect(cues.at(-1)).toBe("word");
  d.feed(true, 510);
  expect(cues.at(-1)).toBe("sending");
});
it("keeps live feedback on the first matching letter", () => {
  expect(alignText("PIP", "P", true).items.map((x) => x.expected)).toEqual([
    "P",
  ]);
  expect(alignText("POINT", "PX", true).items.map((x) => x.kind)).toEqual([
    "correct",
    "incorrect",
  ]);
});

it("inserts one space during a word pause and keeps letters together", () => {
  const d = new TimingDecoder(20);
  let text = "";
  d.onEvent = (e) => {
    if (e.kind === "character" || e.kind === "space") text += e.value;
  };
  for (const start of [10, 250, 1500]) {
    d.feed(true, start);
    d.feed(false, start + 60);
    d.feed(false, start + 240);
    if (start === 250) {
      expect(text).toBe("EE");
      d.feed(false, 730);
      expect(text).toBe("EE ");
      d.feed(false, 1400);
    }
  }
  expect(text).toBe("EE E");
});
