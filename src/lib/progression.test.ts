import { describe, it, expect } from "vitest";
import {
  initialPlayer,
  finishSession,
  levelInfo,
  refreshQuests,
  shopItems,
  achievements,
} from "./progression";
import type { Session } from "./progression";
import {
  words,
  sentences,
  campaignTarget,
  bossPhaseTarget,
} from "../data/content";
const session = (target: string, actual: string): Session => ({
  id: "test",
  date: new Date().toISOString(),
  mode: "Practice",
  target,
  actual,
  accuracy: 0,
  spacing: 100,
  wpm: 20,
  duration: 30,
  xp: 0,
  gold: 0,
  stars: 0,
});
describe("progression", () => {
  it("awards XP for a flawless sentence and tracks real stats", () => {
    const p = refreshQuests(initialPlayer()),
      s = session("CAT", "CAT");
    finishSession(p, s);
    expect(s.xp).toBe(86);
    expect(p.stats.correct).toBe(3);
    expect(p.stats.chars).toBe(3);
    expect(p.gold).toBeGreaterThan(100);
  });
  it("does not count a missing character as all later characters wrong", () => {
    const p = initialPlayer(),
      s = session("THE CAT", "THE AT");
    const r = finishSession(p, s);
    expect(r.alignment.missing).toBe(1);
    expect(r.alignment.items.at(-1)?.kind).toBe("correct");
  });
  it("advances campaign and stars", () => {
    const p = initialPlayer(),
      s = session("TEST", "TEST");
    finishSession(p, s, 1);
    expect(p.campaign[1].stars).toBe(3);
    expect(p.campaign[1].crown).toBe(true);
  });
  it("offers distinct attainable beginner quests", () => {
    const p = refreshQuests(initialPlayer());
    expect(new Set(p.quests.map((q) => q.metric)).size).toBe(5);
    expect(p.quests.some((q) => q.metric === "boss")).toBe(false);
  });
  it("supports large level and content systems", () => {
    expect(levelInfo(1e8).level).toBeGreaterThan(500);
    expect(shopItems.length).toBeGreaterThanOrEqual(60);
    expect(shopItems.some((item) => item.currency === "gems")).toBe(true);
    expect(achievements.length).toBeGreaterThanOrEqual(100);
  });
});

it("ships extensive offline training content and escalating boss phases", () => {
  expect(words.length).toBeGreaterThanOrEqual(1000);
  expect(sentences.length).toBeGreaterThanOrEqual(500);
  expect(campaignTarget(1, 5)).toBe("E T A N");
  expect(bossPhaseTarget(1, 3).length).toBeGreaterThan(
    bossPhaseTarget(1, 1).length,
  );
});
