import type { AudioSettings } from "../audio/microphone";
export type Settings = AudioSettings & {
  autoAdvance: boolean;
  showDecoded: boolean;
  hints: boolean;
  sound: boolean;
  volume: number;
  receiveVolume: number;
  theme: string;
  reducedMotion: boolean;
  fontSize: number;
  storeRecordings: boolean;
  keyDot: string;
  keyDash: string;
  sentenceLength: string;
  customWordList: string;
  wordDifficulty: string;
};
export const defaults: Settings = {
  deviceId: "",
  frequency: 650,
  autoFrequency: true,
  sensitivity: 2,
  noiseThreshold: 0.002,
  wpm: 20,
  autoWpm: false,
  tolerance: 0.35,
  farnsworth: 1,
  charSpacing: 1,
  wordSpacing: 1,
  autoAdvance: false,
  showDecoded: true,
  hints: true,
  sound: true,
  volume: 0.35,
  receiveVolume: 0.5,
  theme: "Midnight",
  reducedMotion: false,
  fontSize: 16,
  storeRecordings: true,
  keyDot: "KeyZ",
  keyDash: "KeyX",
  sentenceLength: "Medium",
  customWordList: "",
  wordDifficulty: "Common",
};
export function loadSettings(): Settings {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("morse-settings") || "{}"),
    };
  } catch {
    return defaults;
  }
}
export function saveSettings(s: Settings) {
  localStorage.setItem("morse-settings", JSON.stringify(s));
}
