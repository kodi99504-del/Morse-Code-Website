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
    [25, 850],
    [27, 2000],
    [35, 1200],
  ]) {
    const processor = new Processor(),
      decoder = new TimingDecoder(wpm);
    let actual = "",
      activeCount = 0,
      inactiveCount = 0,
      stable = false;
    decoder.onEvent = (e) => {
      if (e.kind === "character" || e.kind === "space") actual += e.value;
    };
    processor.port.postMessage = (m: any) => {
      if (m.active) {
        activeCount++;
        inactiveCount = 0;
      } else {
        inactiveCount++;
        activeCount = 0;
      }
      if (!stable && activeCount >= 2) {
        stable = true;
        decoder.feed(true, m.at * 1000);
      } else if (stable && inactiveCount >= 2) {
        stable = false;
        decoder.feed(false, m.at * 1000);
      } else decoder.feed(stable, m.at * 1000);
    };
    const data = synthetic("SOS", wpm, freq, noise, sr, amplitude);
    for (let i = 0; i < data.length; i += 128)
      processor.process([[Float32Array.from(data.slice(i, i + 128))]]);
    decoder.flush((data.length * 1000) / sr);
    expect(actual.trim()).toBe("SOS");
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
