let context: AudioContext | undefined;
export function playSound(type: string, volume = 0.3) {
  if (volume <= 0) return;
  try {
    context ||= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const notes: Record<string, number[]> = {
      click: [550],
      correct: [660, 880],
      wrong: [280, 220],
      xp: [520, 780, 1040],
      coin: [950, 1250],
      quest: [520, 660, 880],
      achievement: [520, 780, 1040, 1320],
      level: [440, 660, 880, 1320],
      chest: [392, 588, 784],
      boss: [330, 440, 660, 880, 1320],
      buy: [690, 920],
      combo: [660, 880, 1100],
    };
    (notes[type] || notes.click).forEach((f, i) => {
      const t = context!.currentTime + i * 0.08,
        o = context!.createOscillator(),
        g = context!.createGain();
      const pack = document.documentElement.dataset.sound || "";
      o.type = pack.endsWith("orbit")
        ? "triangle"
        : pack.endsWith("pulse")
          ? "square"
          : pack.endsWith("comet")
            ? "sawtooth"
            : "sine";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(volume * 0.09, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g).connect(context!.destination);
      o.start(t);
      o.stop(t + 0.18);
    });
  } catch {}
}
export async function playMorse(text: string, wpm: number, volume = 0.5) {
  const { MORSE, unitMs } = await import("../lib/morse");
  context ||= new AudioContext();
  await context.resume();
  const unit = unitMs(wpm) / 1000;
  let t = context.currentTime + 0.05;
  for (const char of text.toUpperCase()) {
    if (char === " ") {
      t += unit * 4;
      continue;
    }
    const pattern = MORSE[char];
    if (!pattern) continue;
    for (const symbol of pattern) {
      const duration = unit * (symbol === "." ? 1 : 3),
        o = context.createOscillator(),
        g = context.createGain();
      o.frequency.value = 650;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.26 * volume, t + 0.005);
      g.gain.setValueAtTime(0.26 * volume, t + duration - 0.005);
      g.gain.linearRampToValueAtTime(0, t + duration);
      o.connect(g).connect(context.destination);
      o.start(t);
      o.stop(t + duration);
      t += duration + unit;
    }
    t += unit * 2;
  }
  return new Promise<void>((resolve) =>
    setTimeout(resolve, Math.max(0, (t - context!.currentTime) * 1000)),
  );
}
