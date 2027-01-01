import { it, expect } from "vitest";
import { TimingDecoder } from "./morse";
import { practiceEvents, practiceCue } from "./practice";

function send(prompt: string | null, pause: number) {
  const decoder = new TimingDecoder(20);
  let text = "";
  decoder.onEvent = (e) => {
    for (const item of practiceEvents(prompt, text.length, e))
      if (item.kind === "character" || item.kind === "space")
        text += item.value;
  };
  let at = 10;
  for (const duration of [60, 180, 60, 180]) {
    decoder.feed(true, at);
    decoder.feed(false, at + duration);
    at += duration + pause;
    decoder.feed(false, at);
  }
  return text;
}
it("groups practice by the prompt even with long pauses or wrong letters", () => {
  expect(send("EE EE", 1500)).toBe("ET ET");
  expect(practiceCue("word", "E")).toBe("letter");
});
it("inserts the practice space even with only letter pauses", () => {
  expect(send("ET ET", 180)).toBe("ET ET");
  expect(practiceCue("letter", "ET ")).toBe("word");
});
it("preserves timed spaces in free transmission", () => {
  expect(send(null, 1500).trim()).toBe("E T E T");
});

it("advances from DOG to RUN only after G", () => {
  let text = "";
  const steps = [];
  for (const value of "DOGRUN") {
    for (const e of [
      { kind: "character", value, at: 0 },
      { kind: "space", value: " ", at: 1500 },
    ] as const) {
      for (const item of practiceEvents("DOG RUN", text.length, e))
        text += item.value;
    }
    steps.push(text);
  }
  expect(steps).toEqual(["D", "DO", "DOG ", "DOG R", "DOG RU", "DOG RUN"]);
});
