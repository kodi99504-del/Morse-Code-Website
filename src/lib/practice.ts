import type { DecodeEvent, KeyCue } from "./morse";

// Apply the prompt's layout after decoding. Never replace a sent character.
export function practiceEvents(
  prompt: string | null,
  position: number,
  e: DecodeEvent,
): DecodeEvent[] {
  if (prompt === null) return [e];
  if (e.kind === "space") return [];
  if (e.kind === "character" && prompt[position + 1] === " ")
    return [e, { kind: "space", value: " ", at: e.at }];
  return [e];
}

export function practiceCue(cue: KeyCue, text: string): KeyCue {
  if (cue !== "word" && cue !== "letter") return cue;
  return text.endsWith(" ") ? "word" : "letter";
}
