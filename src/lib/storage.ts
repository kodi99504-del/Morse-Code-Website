import { openDB } from "idb";
import { initialPlayer, type Player } from "./progression";
const db = () =>
  openDB("morse-odyssey", 1, {
    upgrade(db) {
      db.createObjectStore("data");
      db.createObjectStore("recordings");
    },
  });
export async function loadPlayer() {
  return (await (await db()).get("data", "player")) as Player | undefined;
}
export async function savePlayer(p: Player) {
  await (await db()).put("data", p, "player");
}
export async function saveRecording(id: string, blob: Blob) {
  await (await db()).put("recordings", blob, id);
}
export async function getRecording(id: string) {
  return (await (await db()).get("recordings", id)) as Blob | undefined;
}
export async function clearLocalData() {
  const connection = await db();
  const tx = connection.transaction(["data", "recordings"], "readwrite");
  await Promise.all([
    tx.objectStore("data").clear(),
    tx.objectStore("recordings").clear(),
  ]);
  await tx.done;
}
export async function exportData(p: Player) {
  const settings = JSON.parse(localStorage.getItem("morse-settings") || "{}");
  const json = JSON.stringify({ version: 1, player: p, settings }, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  a.download = "morse-odyssey-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export async function importData(file: File) {
  const data = JSON.parse(await file.text());
  if (
    !data.player ||
    typeof data.player.xp !== "number" ||
    !Array.isArray(data.player.sessions)
  )
    throw Error("Invalid backup");
  const defaults = initialPlayer();
  const player: Player = {
    ...defaults,
    ...data.player,
    stats: { ...defaults.stats, ...data.player.stats },
    equipped: { ...defaults.equipped, ...data.player.equipped },
  };
  await savePlayer(player);
  if (data.settings && typeof data.settings === "object")
    localStorage.setItem("morse-settings", JSON.stringify(data.settings));
  return player;
}
