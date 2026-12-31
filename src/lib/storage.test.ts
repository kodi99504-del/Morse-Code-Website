import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { initialPlayer } from "./progression";
import {
  savePlayer,
  loadPlayer,
  saveRecording,
  getRecording,
  clearLocalData,
} from "./storage";
it("restores progression, owned cosmetics, and audio recordings from IndexedDB", async () => {
  const p = initialPlayer();
  p.xp = 1234;
  p.owned.push("theme-cyberpunk");
  p.campaign[1] = { stars: 3, crown: true };
  await savePlayer(p);
  const restored = await loadPlayer();
  expect(restored?.xp).toBe(1234);
  expect(restored?.owned).toContain("theme-cyberpunk");
  expect(restored?.campaign[1].stars).toBe(3);
  const blob = new Blob(["audio bytes"], { type: "audio/webm" });
  await saveRecording("test-recording", blob);
  expect((await getRecording("test-recording"))?.size).toBe(blob.size);
});

it("clears saved progress and recordings", async () => {
  await clearLocalData();
  expect(await loadPlayer()).toBeUndefined();
  expect(await getRecording("test-recording")).toBeUndefined();
});
