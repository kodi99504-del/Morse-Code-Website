import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Player } from "./progression";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const cloud: SupabaseClient | null =
  url && key ? createClient(url, key) : null;
export async function signIn(email: string) {
  if (!cloud) throw Error("Cloud accounts are not configured");
  const { error } = await cloud.auth.signInWithOtp({ email });
  if (error) throw error;
}
export async function saveCloud(p: Player) {
  if (!cloud) return;
  const { data } = await cloud.auth.getUser();
  if (!data.user) return;
  const { error } = await cloud
    .from("profiles")
    .upsert({
      id: data.user.id,
      username: p.name,
      level: (await import("./progression")).levelInfo(p.xp).level,
      total_xp: p.xp,
      best_wpm: p.bestWpm,
      best_combo: p.bestCombo,
      stars: Object.values(p.campaign).reduce((a, x) => a + x.stars, 0),
      weekly_xp: p.sessions
        .filter((s) => Date.now() - Date.parse(s.date) < 7 * 86400000)
        .reduce((a, s) => a + s.xp, 0),
      characters: p.stats.chars,
      updated_at: new Date().toISOString(),
    });
  if (error) throw error;
  const save = await cloud
    .from("saves")
    .upsert({
      id: data.user.id,
      progress: p,
      updated_at: new Date().toISOString(),
    });
  if (save.error) throw save.error;
}
export async function loadCloud() {
  if (!cloud) return null;
  const { data } = await cloud.auth.getUser();
  if (!data.user) return null;
  const result = await cloud
    .from("saves")
    .select("progress")
    .eq("id", data.user.id)
    .single();
  return (result.data?.progress || null) as Player | null;
}
export async function leaderboard(sort: string) {
  if (!cloud) return [];
  const columns: Record<string, string> = {
    xp: "total_xp",
    wpm: "best_wpm",
    combo: "best_combo",
    stars: "stars",
    weekly: "weekly_xp",
    chars: "characters",
  };
  const { data, error } = await cloud
    .from("profiles")
    .select(
      "username,level,total_xp,best_wpm,best_combo,stars,weekly_xp,characters",
    )
    .order(columns[sort] || "total_xp", { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}
