export const MORSE: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "!": "-.-.--",
  "/": "-..-.",
  "(": "-.--.",
  ")": "-.--.-",
  "&": ".-...",
  ":": "---...",
  ";": "-.-.-.",
  "=": "-...-",
  "+": ".-.-.",
  "-": "-....-",
  _: "..--.-",
  '"': ".-..-.",
  "@": ".--.-.",
  "'": ".----.",
};
export const REVERSE = Object.fromEntries(
  Object.entries(MORSE).map(([k, v]) => [v, k]),
);
export const unitMs = (wpm: number) => 1200 / Math.max(5, Math.min(60, wpm));
export type DecodeEvent = {
  kind: "symbol" | "character" | "space" | "gap";
  value: string;
  at: number;
  duration?: number;
};
export type Measurement = {
  at: number;
  frequency: number;
  strength: number;
  noise: number;
  active: boolean;
  quality: number;
  lockedHz?: number;
  waveform?: number[];
};
export type KeyCue = "sending" | "waiting" | "letter" | "word";
export class TimingDecoder {
  onCue: (cue: KeyCue) => void = () => {};
  private cue: KeyCue = "letter";
  private setCue(value: KeyCue) {
    if (value !== this.cue) {
      this.cue = value;
      this.onCue(value);
    }
  }
  wpm: number;
  tolerance: number;
  farnsworth: number;
  autoWpm: boolean;
  charSpacing: number;
  wordSpacing: number;
  private down = false;
  private edgeAt = 0;
  private pending = "";
  private emittedSpace = false;
  private durations: number[] = [];
  private lastAt = 0;
  onEvent: (event: DecodeEvent) => void = () => {};
  constructor(
    wpm = 20,
    tolerance = 0.35,
    farnsworth = 1,
    autoWpm = false,
    charSpacing = 1,
    wordSpacing = 1,
  ) {
    this.wpm = wpm;
    this.tolerance = tolerance;
    this.farnsworth = farnsworth;
    this.autoWpm = autoWpm;
    this.charSpacing = charSpacing;
    this.wordSpacing = wordSpacing;
  }
  reset() {
    this.down = false;
    this.edgeAt = 0;
    this.pending = "";
    this.emittedSpace = false;
    this.durations = [];
    this.lastAt = 0;
  }
  get raw() {
    return this.pending;
  }
  get dotMs() {
    return this.durations.length
      ? Math.round(
          [...this.durations].sort((a, b) => a - b)[
            Math.floor((this.durations.length - 1) * 0.3)
          ],
        )
      : Math.round(unitMs(this.wpm));
  }
  feed(active: boolean, at: number) {
    if (at < this.lastAt) return;
    this.lastAt = at;
    const dot = unitMs(this.wpm);
    if (active !== this.down) {
      if (active) {
        this.closeGap(at, dot, true);
        this.edgeAt = at;
        this.down = true;
        this.setCue("sending");
      } else {
        const duration = at - this.edgeAt;
        this.down = false;
        this.edgeAt = at;
        this.setCue("waiting");
        if (duration < dot * 0.28) return;
        const symbol = duration < dot * (2 + this.tolerance * 0.55) ? "." : "-";
        this.pending += symbol;
        this.durations.push(symbol === "." ? duration : duration / 3);
        if (this.durations.length > 24) this.durations.shift();
        if (
          this.autoWpm &&
          this.durations.length === 2 &&
          this.durations.every((d) => d < dot * 0.8)
        ) {
          this.wpm = Math.max(
            5,
            Math.min(
              60,
              Math.round(1200 / ((this.durations[0] + this.durations[1]) / 2)),
            ),
          );
        }
        if (this.autoWpm && this.durations.length >= 4) {
          const sorted = [...this.durations].sort((a, b) => a - b);
          const measured = sorted[Math.floor(sorted.length / 2)];
          this.wpm = Math.max(5, Math.min(60, Math.round(1200 / measured)));
        }
        this.onEvent({ kind: "symbol", value: symbol, at, duration });
      }
    } else if (!active) this.closeGap(at, dot, false);
  }
  flush(at: number) {
    if (this.down) this.feed(false, at);
    if (this.pending) this.emitChar(at);
  }
  private closeGap(at: number, dot: number, rising: boolean) {
    if (!this.edgeAt) return;
    const gap = at - this.edgeAt;
    const spacing = Math.max(1, this.farnsworth);
    if (rising)
      this.onEvent({
        kind: "gap",
        value:
          gap >= dot * 5 * spacing * this.wordSpacing
            ? "word"
            : gap >= dot * 2 * spacing
              ? "character"
              : "intra",
        at,
        duration: gap,
      });
    if (
      this.pending &&
      gap >= dot * (1.9 + this.tolerance * 0.5) * spacing * this.charSpacing
    )
      this.emitChar(at);
    if (
      !this.pending &&
      !this.emittedSpace &&
      gap >= dot * 5 * spacing * this.wordSpacing
    ) {
      this.emittedSpace = true;
      this.onEvent({ kind: "space", value: " ", at, duration: gap });
    }
    // Recognition tolerates short gaps. Coach the full standard interval.
    if (!rising && !this.pending) {
      if (this.emittedSpace && gap >= 7 * dot * spacing * this.wordSpacing)
        this.setCue("word");
      else if (
        !this.emittedSpace &&
        gap >= 3 * dot * spacing * this.charSpacing
      )
        this.setCue("letter");
    }
  }
  private emitChar(at: number) {
    const raw = this.pending;
    this.pending = "";
    this.emittedSpace = false;
    this.onEvent({ kind: "character", value: REVERSE[raw] || "�", at });
  }
}
export type Alignment = {
  accuracy: number;
  correct: number;
  incorrect: number;
  missing: number;
  extra: number;
  items: {
    expected: string;
    actual: string;
    kind: "correct" | "incorrect" | "missing" | "extra";
  }[];
};
export function alignText(
  expected: string,
  actual: string,
  live = false,
): Alignment {
  const a = expected.toUpperCase(),
    b = actual.toUpperCase(),
    n = a.length,
    m = b.length;
  const d = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) d[i][0] = i;
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
  const items: Alignment["items"] = [];
  // During transmission, align only to the closest completed prefix.
  let end = n;
  if (live) {
    end = Math.min(m, n);
    for (let k = 0; k <= n; k++) if (d[k][m] < d[end][m]) end = k;
  }
  let i = end,
    j = m;
  while (i || j) {
    if (
      i &&
      j &&
      d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
    ) {
      items.unshift({
        expected: a[--i],
        actual: b[--j],
        kind: a[i] === b[j] ? "correct" : "incorrect",
      });
    } else if (i && d[i][j] === d[i - 1][j] + 1) {
      items.unshift({ expected: a[--i], actual: "", kind: "missing" });
    } else {
      items.unshift({ expected: "", actual: b[--j], kind: "extra" });
    }
  }
  const correct = items.filter((x) => x.kind === "correct").length,
    incorrect = items.filter((x) => x.kind === "incorrect").length,
    missing = items.filter((x) => x.kind === "missing").length,
    extra = items.filter((x) => x.kind === "extra").length;
  return {
    accuracy: Math.max(
      0,
      Math.round((1 - d[end][m] / Math.max(end, m, 1)) * 100),
    ),
    correct,
    incorrect,
    missing,
    extra,
    items,
  };
}
