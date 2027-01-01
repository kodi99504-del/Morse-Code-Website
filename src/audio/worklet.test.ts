import { ToneGate } from "./toneGate";
import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { TimingDecoder, MORSE, unitMs } from "../lib/morse";
function synthetic(
  text: string,
  wpm: number,
  frequency: number,
  noise: number,
  sr = 8000,
  amplitude = 0.11,
) {
  const unit = unitMs(wpm) / 1000,
    segments: { length: number; on: boolean }[] = [];
  for (const char of text) {
    if (char === " ") {
      segments.push({ length: 4 * unit, on: false });
      continue;
    }
    for (const symbol of MORSE[char]) {
      segments.push(
        { length: (symbol === "." ? 1 : 3) * unit, on: true },
        { length: unit, on: false },
      );
    }
    segments.push({ length: 2 * unit, on: false });
  }
  segments.push({ length: 8 * unit, on: false });
  const samples: number[] = [];
  let phase = 0,
    random = 123456;
  for (const s of segments)
    for (let i = 0; i < Math.round(s.length * sr); i++) {
      random = (1664525 * random + 1013904223) >>> 0;
      phase += (2 * Math.PI * frequency) / sr;
      samples.push(
        (s.on ? amplitude * Math.sin(phase) : 0) +
          noise * ((random / 4294967296) * 2 - 1),
      );
    }
  return samples;
}
it.each([
  [8000, 0.11, 0.001],
  [44100, 0.001, 0.0002],
  [48000, 0.0008, 0.0002],
  [48000, 0.1, 0.0002],
])("decodes noisy tones at %i Hz sample rate", (sr, amplitude, noise) => {
  const code = readFileSync("public/tone-worklet.js", "utf8");
  let Processor: any;
  class Base {
    port = {
      onmessage: null as null | ((e: { data: any }) => void),
      postMessage: (_data: any) => {},
    };
  }
  runInNewContext(code, {
    sampleRate: sr,
    AudioWorkletProcessor: Base,
    registerProcessor: (_name: string, p: any) => {
      Processor = p;
    },
    Math,
  });
  for (const [wpm, freq] of [
    [15, 650],
    [20, 200],
    [20, 687],
    [20, 700],
    [20, 750],
    [20, 800],
    [25, 850],
    [27, 2000],
    [35, 1200],
  ]) {
    const processor = new Processor(),
      decoder = new TimingDecoder(wpm);
    const gate = new ToneGate();
    let actual = "";
    decoder.onEvent = (e) => {
      if (e.kind === "character" || e.kind === "space") actual += e.value;
    };
    processor.port.postMessage = (m: any) => gate.feed(m, decoder);
    const message =
      freq === 800
        ? "A A R M"
        : freq === 750
          ? "E I T"
          : freq === 700
            ? "E I"
            : wpm === 20
              ? "R R L"
              : "SOS";
    const data = synthetic(message, wpm, freq, noise, sr, amplitude);
    if (freq === 800) {
      // First A has a delayed reflection after the dash. Second A has
      // residual energy between the dit and dah. Keep real R and M intact.
      for (let i = 0; i < data.length; i++) {
        const ms = (i * 1000) / sr;
        if ((ms >= 360 && ms < 420) || (ms >= 780 && ms < 840))
          data[i] = amplitude * 0.47 * Math.sin((2 * Math.PI * freq * i) / sr);
      }
    } else if (freq === 750) {
      // A weak trailing tone extends the first dit past dash length and
      // bridges two separate dits. The final dash is intentional.
      for (let i = 0; i < data.length; i++) {
        const ms = (i * 1000) / sr;
        if ((ms >= 60 && ms < 162) || (ms >= 540 && ms < 600))
          data[i] = amplitude * 0.24 * Math.sin((2 * Math.PI * freq * i) / sr);
      }
    } else if (freq === 700) {
      // One broken dit with a delayed echo, then two intentional dits.
      for (let i = 0; i < data.length; i++) {
        const ms = (i * 1000) / sr;
        if (ms >= 25 && ms < 35) data[i] = 0;
        if (ms >= 120 && ms < 180)
          data[i] = amplitude * 0.16 * Math.sin((2 * Math.PI * freq * i) / sr);
      }
    } else if (wpm === 20) {
      for (let i = 0; i < data.length; i++) {
        const ms = (i * 1000) / sr;
        // Brief loss inside the dash, a false dit, an echo and unrelated pitch.
        if (ms >= 198 && ms < 210) data[i] = 0;
        if (ms >= 480 && ms < 510)
          data[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / sr);
        if (ms >= 540 && ms < 594)
          data[i] = amplitude * 0.14 * Math.sin((2 * Math.PI * freq * i) / sr);
        if (ms >= 610 && ms < 770)
          data[i] = 0.1 * Math.sin((2 * Math.PI * 990 * i) / sr);
      }
    }
    for (let i = 0; i < data.length; i += 128)
      processor.process([[Float32Array.from(data.slice(i, i + 128))]]);
    decoder.flush((data.length * 1000) / sr);
    expect(actual.trim(), String(wpm)).toBe(message);
  }
});
it.each(["broadband", "harmonics"])(
  "rejects %s without a Morse tone",
  (source) => {
    const code = readFileSync("public/tone-worklet.js", "utf8");
    let Processor: any;
    class Base {
      port = {
        onmessage: null as null | ((e: { data: any }) => void),
        postMessage: (_data: any) => {},
      };
    }
    runInNewContext(code, {
      sampleRate: 8000,
      AudioWorkletProcessor: Base,
      registerProcessor: (_name: string, p: any) => {
        Processor = p;
      },
      Math,
    });
    const processor = new Processor();
    let active = 0;
    processor.port.postMessage = (m: any) => {
      if (m.active) active++;
    };
    const data = synthetic("", 20, 650, 0.01).map((x, i) => {
      if (source === "broadband") return x;
      const phase = (2 * Math.PI * 210 * i) / 8000;
      return (
        0.05 * (Math.sin(phase) + Math.sin(2 * phase) + Math.sin(3 * phase))
      );
    });
    for (let i = 0; i < data.length; i += 128)
      processor.process([[Float32Array.from(data.slice(i, i + 128))]]);
    expect(active).toBe(0);
  },
);

it.each([true, false])(
  "holds one pitch through long pauses (automatic %s)",
  (auto) => {
    const sr = 8000;
    const gate = new ToneGate();
    const decoder = new TimingDecoder(20);
    let text = "";
    decoder.onEvent = (e) => {
      if (e.kind === "character" || e.kind === "space") text += e.value;
    };
    let processor: any;
    runInNewContext(readFileSync("public/tone-worklet.js", "utf8"), {
      sampleRate: sr,
      Math,
      AudioWorkletProcessor: class {
        port = { postMessage: (frame: any) => gate.feed(frame, decoder) };
      },
      registerProcessor: (_: string, P: any) => {
        processor = new P();
      },
    });
    processor.port.onmessage({ data: { auto, frequency: 700 } });
    const play = (samples: number[]) => {
      for (let i = 0; i < samples.length; i += 128)
        processor.process([[Float32Array.from(samples.slice(i, i + 128))]]);
    };
    if (!auto) play(synthetic("T", 20, 720, 0.001));
    play(synthetic("E", 20, 700, 0.001));
    play(Array(5 * sr).fill(0));
    for (const f of [720, 740, 760, 1000]) play(synthetic("T", 20, f, 0.001));
    play(synthetic("R", 20, 700, 0.001));
    expect(text.trim()).toBe("E R");
  },
);

it("keeps a slow A from becoming M when a weaker tail extends the dit", () => {
  const gate = new ToneGate();
  const decoder = new TimingDecoder(20);
  let text = "";
  decoder.onEvent = (e) => {
    if (e.kind === "character") text += e.value;
  };
  // A slightly slower keyer with 80 ms dits and a 120 ms element gap.
  for (let ms = 0; ms < 900; ms += 6) {
    const strength =
      ms < 80 ? 1 : ms < 150 ? 0.46 : ms < 200 ? 0 : ms < 440 ? 1 : 0;
    gate.feed(
      {
        at: ms / 1000,
        frequency: 700,
        active: strength > 0,
        strength,
        quality: 1.4,
        noise: 0,
      },
      decoder,
    );
  }
  expect(text).toBe("A");
});
