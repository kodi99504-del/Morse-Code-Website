import { alignText } from "./morse";
import { worlds } from "../data/content";
export type Quest = {
  id: string;
  label: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
  metric: string;
};
export type Session = {
  id: string;
  date: string;
  mode: string;
  target: string;
  actual: string;
  accuracy: number;
  spacing: number;
  wpm: number;
  duration: number;
  xp: number;
  gold: number;
  stars: number;
  recordingId?: string;
  timeline?: { at: number; kind: string; value: string; duration?: number }[];
  timingConsistency?: number;
  dotMs?: number;
  dashMs?: number;
  longestCombo?: number;
};
export type Player = {
  name: string;
  avatar: string;
  xp: number;
  gold: number;
  gems: number;
  streak: number;
  lastPlayed: string;
  unlockedWorld: number;
  combo: number;
  bestCombo: number;
  bestWpm: number;
  sessions: Session[];
  campaign: Record<number, { stars: number; crown: boolean }>;
  owned: string[];
  equipped: Record<string, string>;
  achievements: string[];
  claimedChest: string;
  dailyBonusClaimed: string;
  quests: Quest[];
  questDate: string;
  weekly: Quest[];
  weekKey: string;
  stats: {
    chars: number;
    attempted: number;
    correct: number;
    mistakes: number;
    words: number;
    sentences: number;
    practiceSeconds: number;
    bosses: number;
    letters: Record<string, { attempts: number; correct: number }>;
  };
};
export const initialPlayer = (): Player => ({
  name: "Operator",
  avatar: "✦",
  xp: 0,
  gold: 100,
  gems: 0,
  streak: 0,
  lastPlayed: "",
  unlockedWorld: 1,
  combo: 0,
  bestCombo: 0,
  bestWpm: 0,
  sessions: [],
  campaign: {},
  owned: ["theme-midnight"],
  equipped: { theme: "theme-midnight" },
  achievements: [],
  claimedChest: "",
  dailyBonusClaimed: "",
  quests: [],
  questDate: "",
  weekly: [],
  weekKey: "",
  stats: {
    chars: 0,
    attempted: 0,
    correct: 0,
    mistakes: 0,
    words: 0,
    sentences: 0,
    practiceSeconds: 0,
    bosses: 0,
    letters: {},
  },
});
export const xpToLevel = (level: number) =>
  Math.round(100 + level * 36 + Math.pow(level, 1.35) * 9);
export function levelInfo(xp: number) {
  let level = 1,
    remaining = xp;
  while (remaining >= xpToLevel(level) && level < 10000) {
    remaining -= xpToLevel(level);
    level++;
  }
  return { level, within: remaining, needed: xpToLevel(level) };
}
export const ranks = [
  "Recruit",
  "Apprentice",
  "Signal Operator",
  "Radio Operator",
  "Specialist",
  "Expert",
  "Veteran",
  "Elite",
  "Master",
  "Grandmaster",
  "Legendary Operator",
  "Transmission God",
];
export const rankBadges = [
  "◈",
  "✧",
  "⌁",
  "◉",
  "◇",
  "ϟ",
  "✦",
  "◆",
  "★",
  "♛",
  "☄",
  "✺",
];
export const rankBadgeFor = (level: number) =>
  rankBadges[Math.min(rankBadges.length - 1, Math.floor((level - 1) / 25))];
export const rankFor = (level: number) =>
  ranks[Math.min(ranks.length - 1, Math.floor((level - 1) / 25))];
export const comboMultiplier = (n: number) =>
  n >= 500
    ? 5
    : n >= 250
      ? 4
      : n >= 100
        ? 3
        : n >= 50
          ? 2
          : n >= 25
            ? 1.5
            : n >= 10
              ? 1.25
              : n >= 5
                ? 1.1
                : 1;
const questTemplates = [
  ["Signal Steps", "Transmit correct characters", 100, "correct", 150],
  ["Daily Dispatch", "Complete sentences", 3, "sentences", 200],
  ["Steady Hand", "Reach a perfect combo", 25, "combo", 200],
  ["World Traveler", "Complete campaign levels", 2, "campaign", 250],
  ["Earn Your Stripes", "Earn XP", 500, "xp", 150],
  ["On the Air", "Practice for minutes", 10, "minutes", 180],
  ["Word Wizard", "Transmit words", 25, "words", 170],
  ["Precision Work", "Score 98% or higher", 2, "precision", 220],
  ["Speed Burst", "Complete at 20 WPM", 1, "speed", 200],
  ["Boss Breaker", "Defeat a boss", 1, "boss", 400],
] as const;
export function refreshQuests(p: Player, now = new Date()) {
  const day = now.toISOString().slice(0, 10),
    week = `${now.getUTCFullYear()}-${Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 1)) / 604800000)}`;
  const pool = questTemplates.filter(
    (t) => t[3] !== "boss" || Object.keys(p.campaign).length >= 20,
  );
  const ordered = (seed: number) =>
    [...pool].sort((a, b) => {
      const hash = (s: string) =>
        [...s].reduce((v, c) => (v * 31 + c.charCodeAt(0)) >>> 0, seed);
      return hash(a[0]) - hash(b[0]);
    });
  if (p.questDate !== day) {
    p.questDate = day;
    p.quests = ordered(now.getUTCDate())
      .slice(0, 5)
      .map((t, i) => ({
        id: `d-${day}-${i}`,
        label: t[1],
        target: t[2],
        progress: 0,
        reward: t[4],
        claimed: false,
        metric: t[3],
      }));
  }
  if (p.weekKey !== week) {
    p.weekKey = week;
    p.weekly = ordered(now.getUTCDate() + 7)
      .slice(0, 3)
      .map((t, i) => ({
        id: `w-${week}-${i}`,
        label: t[1],
        target: t[2] * 5,
        progress: 0,
        reward: t[4] * 5,
        claimed: false,
        metric: t[3],
      }));
  }
  return p;
}
export function progressQuests(p: Player, change: Record<string, number>) {
  for (const q of [...p.quests, ...p.weekly])
    q.progress = Math.min(
      q.target,
      q.metric === "combo"
        ? Math.max(q.progress, change.combo || 0)
        : q.progress + (change[q.metric] || 0),
    );
}
export type Achievement = {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: string;
  reward: number;
  metric: string;
  threshold: number;
};
const families = [
  ["Signal", "Characters sent", "chars", "⌁"],
  ["Precision", "Correct characters", "correct", "◎"],
  ["Words", "Words transmitted", "words", "▤"],
  ["Dispatch", "Sentences completed", "sentences", "✉"],
  ["Veteran", "Minutes practiced", "minutes", "◷"],
  ["Combo", "Longest perfect combo", "combo", "ϟ"],
  ["Speed", "Fastest WPM", "wpm", "➤"],
  ["Explorer", "Campaign levels cleared", "campaign", "◇"],
  ["Collector", "Campaign stars earned", "stars", "★"],
  ["Champion", "Bosses defeated", "boss", "♛"],
];
const achievementThresholds: Record<string, number[]> = {
  chars: [1, 100, 1000, 5000, 10000, 25000, 50000, 100000, 500000, 1000000],
  correct: [1, 100, 1000, 5000, 10000, 25000, 50000, 100000, 500000, 1000000],
  words: [1, 10, 100, 500, 1000, 5000, 10000, 25000, 50000, 100000],
  sentences: [1, 5, 10, 25, 50, 100, 250, 500, 1000, 5000],
  minutes: [1, 10, 30, 60, 120, 300, 600, 1200, 3000, 10000],
  combo: [5, 10, 25, 50, 100, 250, 500, 750, 1000, 2000],
  wpm: [5, 10, 15, 19, 20, 25, 27, 30, 35, 40],
  campaign: [1, 3, 5, 10, 25, 50, 100, 150, 225, 300],
  stars: [1, 5, 10, 25, 50, 100, 250, 500, 750, 900],
  boss: [1, 2, 3, 4, 5, 6, 7, 8, 10, 12],
};
export const achievements: Achievement[] = families.flatMap(
  ([name, description, metric, icon]) =>
    achievementThresholds[metric].map((threshold, i) => ({
      id: `${metric}-${threshold}`,
      name: `${name} ${["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][i]}`,
      description: `${description}: ${threshold}`,
      icon,
      rarity:
        i < 3
          ? "common"
          : i < 5
            ? "rare"
            : i < 7
              ? "epic"
              : i < 9
                ? "legendary"
                : "mythic",
      reward: 25 * (i + 1),
      metric,
      threshold,
    })),
);
export function achievementValue(p: Player, metric: string) {
  switch (metric) {
    case "chars":
      return p.stats.chars;
    case "correct":
      return p.stats.correct;
    case "words":
      return p.stats.words;
    case "sentences":
      return p.stats.sentences;
    case "minutes":
      return Math.floor(p.stats.practiceSeconds / 60);
    case "combo":
      return p.bestCombo;
    case "wpm":
      return p.bestWpm;
    case "campaign":
      return Object.keys(p.campaign).length;
    case "stars":
      return Object.values(p.campaign).reduce((a, x) => a + x.stars, 0);
    case "boss":
      return p.stats.bosses;
    default:
      return 0;
  }
}
export function unlockAchievements(p: Player) {
  const unlocked = achievements.filter(
    (a) =>
      !p.achievements.includes(a.id) &&
      achievementValue(p, a.metric) >= a.threshold,
  );
  for (const a of unlocked) {
    p.achievements.push(a.id);
    p.gold += a.reward;
  }
  return unlocked;
}
export const shopCategories = [
  "avatar",
  "frame",
  "title",
  "theme",
  "background",
  "waveform",
  "symbol",
  "xpbar",
  "victory",
  "sound",
  "combo",
  "levelup",
  "console",
];
export type ShopItem = {
  id: string;
  name: string;
  category: string;
  price: number;
  currency: "gold" | "gems";
  rarity: string;
  icon: string;
};
export const shopItems: ShopItem[] = [
  ...[
    "Midnight",
    "Cyberpunk",
    "Emerald Terminal",
    "Royal Purple",
    "Arctic Blue",
    "Sunset",
    "Deep Space",
    "Retro Radio",
    "Crimson",
    "Golden Operator",
  ].map((name, i) => ({
    id: `theme-${name.toLowerCase().replaceAll(" ", "-")}`,
    name,
    category: "theme",
    price: i === 9 ? 18 : i * 150,
    currency: i === 9 ? ("gems" as const) : ("gold" as const),
    rarity: i > 7 ? "legendary" : i > 4 ? "epic" : "rare",
    icon: "◈",
  })),
  ...shopCategories
    .filter((x) => x !== "theme")
    .flatMap((category) =>
      ["Nova", "Orbit", "Pulse", "Comet", "Aurora"].map((name, i) => ({
        id: `${category}-${name.toLowerCase()}`,
        name: `${name} ${category}`,
        category,
        price: i === 4 ? 8 : 100 + i * 125,
        currency: i === 4 ? ("gems" as const) : ("gold" as const),
        rarity: ["common", "rare", "rare", "epic", "legendary"][i],
        icon: ["✦", "◉", "ϟ", "☄", "✧"][i],
      })),
    ),
];
export const bossRewards: ShopItem[] = worlds.map((w) => ({
  id: `boss-title-${w.id}`,
  name: `${w.name} Victor`,
  category: "title",
  price: 0,
  currency: "gold",
  rarity: "legendary",
  icon: "♛",
}));
export function finishSession(
  p: Player,
  session: Session,
  campaignId?: number,
) {
  const al = alignText(session.target, session.actual),
    before = levelInfo(p.xp).level;
  if (session.mode === "Free Transmission") {
    const count = session.actual.replace(/\s/g, "").length;
    session.xp =
      count * 2 + session.actual.trim().split(/\s+/).filter(Boolean).length * 5;
    session.gold = Math.round(session.xp / 8);
    p.xp += session.xp;
    p.gold += session.gold;
    p.stats.chars += count;
    p.stats.words += session.actual.trim().split(/\s+/).filter(Boolean).length;
    p.stats.practiceSeconds += session.duration;
    p.sessions.unshift(session);
    progressQuests(p, {
      chars: count,
      words: session.actual.trim().split(/\s+/).filter(Boolean).length,
      xp: session.xp,
      minutes: Math.floor(session.duration / 60),
    });
    return {
      alignment: al,
      unlocked: unlockAchievements(p),
      leveled: levelInfo(p.xp).level > before,
    };
  }
  let combo = p.combo;
  let longestCombo = combo;
  let earned = 0;
  for (const item of al.items) {
    if (item.kind === "correct" && item.expected !== " ") {
      combo++;
      longestCombo = Math.max(longestCombo, combo);
      earned += Math.round(2 * comboMultiplier(combo));
    } else if (item.kind !== "correct" && item.expected !== " ") combo = 0;
    const letter = item.expected;
    if (letter && letter !== " ") {
      const s = p.stats.letters[letter] || { attempts: 0, correct: 0 };
      s.attempts++;
      if (item.kind === "correct") s.correct++;
      p.stats.letters[letter] = s;
    }
  }
  p.combo = combo;
  session.longestCombo = longestCombo;
  p.bestCombo = Math.max(p.bestCombo, combo);
  const words = session.actual.trim().split(/\s+/).filter(Boolean).length;
  const correctWords = session.target
    .trim()
    .split(/\s+/)
    .filter((w, i) => w === session.actual.trim().split(/\s+/)[i]).length;
  earned += correctWords * 5;
  if (al.accuracy >= 80) earned += 25;
  if (al.accuracy === 100) earned += 50;
  if (campaignId && al.accuracy >= 80) earned += 100;
  if (campaignId && campaignId % 25 === 0 && al.accuracy >= 80) {
    earned += 500;
    p.stats.bosses++;
    p.gems += 10;
    const reward = `boss-title-${Math.ceil(campaignId / 25)}`;
    if (!p.owned.includes(reward)) p.owned.push(reward);
  }
  session.xp = earned;
  session.gold = earned > 0 ? Math.max(5, Math.round(earned / 8)) : 0;
  session.stars =
    al.accuracy >= 98 ? 3 : al.accuracy >= 90 ? 2 : al.accuracy >= 80 ? 1 : 0;
  p.xp += earned;
  p.gold += session.gold;
  p.stats.chars += session.actual.replace(/\s/g, "").length;
  p.stats.attempted += al.items.filter(
    (x) => x.expected !== " " && x.actual !== " ",
  ).length;
  p.stats.correct += al.items.filter(
    (x) => x.kind === "correct" && x.expected !== " ",
  ).length;
  p.stats.mistakes += al.items.filter(
    (x) => x.kind !== "correct" && x.expected !== " " && x.actual !== " ",
  ).length;
  p.stats.words += words;
  p.stats.sentences++;
  p.stats.practiceSeconds += session.duration;
  if (al.accuracy >= 80) p.bestWpm = Math.max(p.bestWpm, session.wpm);
  p.sessions.unshift(session);
  if (p.sessions.length > 1000) p.sessions.length = 1000;
  if (campaignId && session.stars) {
    const old = p.campaign[campaignId];
    p.campaign[campaignId] = {
      stars: Math.max(old?.stars || 0, session.stars),
      crown: !!(old?.crown || al.accuracy === 100),
    };
  }
  progressQuests(p, {
    correct: al.correct,
    chars: session.actual.length,
    words,
    sentences: 1,
    combo: p.bestCombo,
    campaign: campaignId && session.stars ? 1 : 0,
    xp: earned,
    minutes: Math.floor(session.duration / 60),
    precision: al.accuracy >= 98 ? 1 : 0,
    speed: session.wpm >= 20 ? 1 : 0,
    boss: campaignId && campaignId % 25 === 0 && session.stars ? 1 : 0,
  });
  const unlocked = unlockAchievements(p);
  return { alignment: al, unlocked, leveled: levelInfo(p.xp).level > before };
}
