import { useEffect, useRef, useState } from "react";
import {
  Home,
  Map,
  Radio,
  CalendarDays,
  Trophy,
  ChartNoAxesColumn,
  ShoppingBag,
  Settings as SettingsIcon,
  Medal,
  Coins,
  Gem,
  Flame,
  ChevronRight,
  Gift,
  Play,
  Download,
  Upload,
  Trash2,
  Menu,
  X,
  Target,
  UserRound,
  Cloud,
  Check,
  LockKeyhole,
  Clock3,
  Star,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import Training from "./Training";
import Calibration from "./Calibration";
import {
  worlds,
  words,
  pickSentence,
  campaignTarget,
  bossPhaseTarget,
} from "./data/content";
import {
  initialPlayer,
  refreshQuests,
  finishSession,
  levelInfo,
  rankFor,
  rankBadgeFor,
  achievements,
  shopItems,
  bossRewards,
  shopCategories,
  achievementValue,
  type Player,
  type Session,
  type Quest,
} from "./lib/progression";
import {
  loadPlayer,
  savePlayer,
  exportData,
  importData,
  clearLocalData,
  getRecording,
} from "./lib/storage";
import { loadSettings, saveSettings, type Settings } from "./lib/settings";
import { cloud, signIn, saveCloud, loadCloud, leaderboard } from "./lib/cloud";
import { playSound } from "./audio/sfx";
import { MORSE } from "./lib/morse";
import "./style.css";
type Page =
  | "Home"
  | "Adventure"
  | "Practice"
  | "Daily Quests"
  | "Achievements"
  | "Leaderboards"
  | "Shop"
  | "Statistics"
  | "Settings";
const nav = [
  Home,
  Map,
  Radio,
  CalendarDays,
  Medal,
  Trophy,
  ShoppingBag,
  ChartNoAxesColumn,
  SettingsIcon,
];
const pages: Page[] = [
  "Home",
  "Adventure",
  "Practice",
  "Daily Quests",
  "Achievements",
  "Leaderboards",
  "Shop",
  "Statistics",
  "Settings",
];
const format = (n: number) => new Intl.NumberFormat().format(n);
const date = () => new Date().toISOString().slice(0, 10);
function usePlayer() {
  const [p, setP] = useState<Player | null>(null);
  useEffect(() => {
    loadPlayer()
      .then((saved) =>
        setP(
          refreshQuests(
            saved
              ? {
                  ...initialPlayer(),
                  ...saved,
                  stats: { ...initialPlayer().stats, ...saved.stats },
                }
              : initialPlayer(),
          ),
        ),
      )
      .catch(() => setP(refreshQuests(initialPlayer())));
  }, []);
  useEffect(() => {
    if (p) void savePlayer(p);
  }, [p]);
  useEffect(() => {
    const timer = setInterval(
      () =>
        setP((old) =>
          old
            ? old.questDate !== date()
              ? refreshQuests(structuredClone(old))
              : old
            : old,
        ),
      60000,
    );
    return () => clearInterval(timer);
  }, []);
  const change = (fn: (p: Player) => void) =>
    setP((old) => {
      if (!old) return old;
      const next = structuredClone(old);
      fn(next);
      return next;
    });
  return { p, change, setP };
}
function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`card ${className}`}>{children}</div>;
}
function Header({
  p,
  page,
  setPage,
}: {
  p: Player;
  page: Page;
  setPage: (p: Page) => void;
}) {
  const level = levelInfo(p.xp);
  return (
    <header className="topbar">
      <div className="topbar-title">
        <span className="overline">MORSE ODYSSEY / {page.toUpperCase()}</span>
        <h1>{page}</h1>
      </div>
      <div className="topbar-right">
        <div className="top-currency">
          <span>
            <Coins size={16} />
            {format(p.gold)}
          </span>
          <span>
            <Gem size={16} />
            {format(p.gems)}
          </span>
          <span>
            <Flame size={16} />
            {p.streak}
          </span>
        </div>
        <div
          className="player-pill"
          onClick={() => setPage("Settings")}
          role="button"
          tabIndex={0}
        >
          <div className="avatar">
            {shopItems.find((i) => i.id === p.equipped.avatar)?.icon ||
              p.avatar}
          </div>
          <div className="player-info">
            <strong>{p.name}</strong>
            <small>
              LVL {level.level} ·{" "}
              {[...shopItems, ...bossRewards].find(
                (i) => i.id === p.equipped.title,
              )?.name || rankFor(level.level)}
            </small>
            <div className="mini-progress">
              <div
                style={{ width: `${(100 * level.within) / level.needed}%` }}
              />
            </div>
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={() => setPage("Settings")}
          aria-label="Settings"
        >
          <SettingsIcon size={19} />
        </button>
      </div>
    </header>
  );
}
export default function App() {
  const { p, change, setP } = usePlayer();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [page, setPage] = useState<Page>("Home"),
    [mobileMenu, setMobileMenu] = useState(false),
    [training, setTraining] = useState<{
      mode: string;
      target: string;
      campaignId?: number;
    } | null>(null),
    [last, setLast] = useState<Session | undefined>(),
    [notice, setNotice] = useState(""),
    [levelUp, setLevelUp] = useState<number | undefined>(),
    [selectedWorld, setSelectedWorld] = useState(1),
    [bossPhase, setBossPhase] = useState(1),
    [round, setRound] = useState(0),
    [length, setLength] = useState("Medium"),
    [wordLength, setWordLength] = useState(5),
    [timeLimit, setTimeLimit] = useState(30),
    [custom, setCustom] = useState(""),
    [shopCategory, setShopCategory] = useState("theme"),
    [selectedItem, setSelectedItem] = useState<string | null>(null),
    [lbSort, setLbSort] = useState("xp"),
    [lbRows, setLbRows] = useState<Record<string, unknown>[]>([]),
    [lbLoading, setLbLoading] = useState(false),
    [deviceList, setDeviceList] = useState<MediaDeviceInfo[]>([]),
    [email, setEmail] = useState(""),
    [accountMessage, setAccountMessage] = useState(""),
    [search, setSearch] = useState(""),
    [focusLetter, setFocusLetter] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const notify = (s: string) => {
    setNotice(s);
    setTimeout(() => setNotice(""), 4300);
  };
  useEffect(() => {
    for (const category of shopCategories)
      document.documentElement.dataset[category] = p?.equipped[category] || "";
  }, [p?.equipped]);
  useEffect(() => {
    saveSettings(settings);
    document.documentElement.style.fontSize = `${settings.fontSize}px`;
    document.documentElement.dataset.theme = settings.theme
      .toLowerCase()
      .replaceAll(" ", "-");
    document.documentElement.classList.toggle(
      "reduced",
      settings.reducedMotion,
    );
  }, [settings]);
  useEffect(() => {
    if (!cloud) return;
    setLbLoading(true);
    leaderboard(lbSort)
      .then((rows) => setLbRows(rows))
      .catch(() => setLbRows([]))
      .finally(() => setLbLoading(false));
  }, [lbSort, page]);
  useEffect(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((d) => setDeviceList(d.filter((x) => x.kind === "audioinput")))
      .catch(() => {});
  }, [page]);
  useEffect(() => {
    if (levelUp && settings.sound) playSound("level", settings.volume);
  }, [levelUp]);
  if (!p) return <div className="loading">Tuning your signal…</div>;
  const level = levelInfo(p.xp),
    activeWorld = Math.min(
      12,
      Math.max(
        p.unlockedWorld || 1,
        Math.ceil((Object.keys(p.campaign).length + 1) / 25),
      ),
    ),
    completed = Object.keys(p.campaign).length;
  const tone = (kind: string) => {
    if (settings.sound && !training) playSound(kind, settings.volume);
  };
  const go = (to: Page) => {
    setPage(to);
    setMobileMenu(false);
    setTraining(null);
    tone("click");
  };
  const nextChallenge = () => {
    if (!training) return;
    const { mode, campaignId } = training;
    if (campaignId) {
      if (last && last.accuracy < 80) {
        setTraining({ ...training });
        setRound((r) => r + 1);
        setLast(undefined);
        return;
      }
      if (campaignId % 25 === 0 && bossPhase < 3) {
        const phase = bossPhase + 1;
        setBossPhase(phase);
        setTraining({
          mode: "Adventure",
          target: bossPhaseTarget(Math.ceil(campaignId / 25), phase),
          campaignId,
        });
        setRound((r) => r + 1);
        setLast(undefined);
        return;
      }
      const next = Math.min(300, campaignId + 1);
      setBossPhase(1);
      setTraining({
        mode: "Adventure",
        target: campaignTarget(Math.ceil(next / 25), ((next - 1) % 25) + 1),
        campaignId: next,
      });
      setRound((r) => r + 1);
    } else {
      if (mode === "Speed Climb" && (last?.accuracy || 0) >= 80) {
        setSettings((v) => ({ ...v, wpm: Math.min(60, v.wpm + 2) }));
        notify(
          `Set your physical keyer to ${Math.min(60, settings.wpm + 2)} WPM`,
        );
      }
      startMode(mode);
    }
  };
  const startMode = (mode: string, id?: number, targetOverride?: string) => {
    let target = targetOverride || "";
    if (id && id % 25 === 0) target = bossPhaseTarget(Math.ceil(id / 25), 1);
    if (!target) {
      if (mode === "Random Letters")
        target = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(Math.random() * 26)];
      else if (mode === "Random Words") {
        const customWords = settings.customWordList
          .toUpperCase()
          .split(/[^A-Z]+/)
          .filter(Boolean);
        const source = customWords.length
          ? customWords
          : words.slice(
              0,
              settings.wordDifficulty === "Common"
                ? 300
                : settings.wordDifficulty === "Intermediate"
                  ? 800
                  : 1200,
            );
        const pool = source.filter((w) => w.length === wordLength);
        target = (
          pool[Math.floor(Math.random() * pool.length)] ||
          source[Math.floor(Math.random() * source.length)] ||
          "SIGNAL"
        ).toUpperCase();
      } else if (mode === "Numbers Only")
        target = Array.from({ length: 6 }, () =>
          Math.floor(Math.random() * 10),
        ).join("");
      else if (mode === "Difficult Letters") {
        const entries = Object.entries(p.stats.letters).sort(
          (a, b) => a[1].correct / a[1].attempts - b[1].correct / b[1].attempts,
        );
        target = entries[0]?.[0] || "Q";
      } else if (mode === "Custom Text")
        target =
          custom
            .toUpperCase()
            .replace(/[^A-Z0-9 .,?!/]/g, "")
            .trim() || "CUSTOM MESSAGE";
      else if (mode === "Free Transmission") target = "";
      else if (mode === "Time Attack")
        target = Array.from(
          {
            length: Math.max(
              3,
              Math.ceil((((timeLimit * settings.wpm) / 60) * 5) / 35),
            ),
          },
          () => pickSentence("Short"),
        ).join(" ");
      else
        target = pickSentence(
          length,
          p.sessions.slice(0, 20).map((s) => s.target),
        );
    }
    setTraining({ mode, target, campaignId: id });
    setRound((r) => r + 1);
    setBossPhase(1);
    setLast(undefined);
    setPage(id ? "Adventure" : "Practice");
  };
  const finish = (s: Session) => {
    const next = structuredClone(p);
    const beforeLevel = levelInfo(next.xp).level;
    const result = finishSession(
      next,
      s,
      training?.campaignId &&
        (training.campaignId % 25 !== 0 || bossPhase === 3)
        ? training.campaignId
        : undefined,
    );
    if (training?.mode === "Placement Test" && s.accuracy >= 80) {
      const placement = Math.min(
        12,
        Math.max(2, Math.floor((s.wpm - 10) / 4) + 2),
      );
      next.unlockedWorld = Math.max(next.unlockedWorld || 1, placement);
      notify(`Placement complete: World ${placement} unlocked`);
    }
    const today = date();
    if (next.lastPlayed !== today) {
      const yesterday = new Date(Date.now() - 86400000)
        .toISOString()
        .slice(0, 10);
      next.streak = next.lastPlayed === yesterday ? next.streak + 1 : 1;
      next.lastPlayed = today;
    }
    const afterLevel = levelInfo(next.xp).level;
    if (afterLevel > beforeLevel) {
      for (let l = beforeLevel + 1; l <= afterLevel; l++) {
        next.gold += 50 + l * 5;
        if (l % 5 === 0) next.gems += 2;
      }
      if (rankFor(afterLevel) !== rankFor(beforeLevel))
        notify(`New rank: ${rankFor(afterLevel)}`);
    }
    setP(next);
    setLast({ ...s });
    if (result.unlocked.length)
      notify(`Achievement unlocked: ${result.unlocked[0].name}`);
    if (result.leveled)
      setTimeout(() => setLevelUp(levelInfo(next.xp).level), 250);
    if (cloud) void saveCloud(next).catch(() => {});
  };
  const claimQuest = (q: Quest) => {
    if (q.progress < q.target || q.claimed) return;
    change((next) => {
      const before = levelInfo(next.xp).level;
      const found = [...next.quests, ...next.weekly].find((x) => x.id === q.id);
      if (found) {
        found.claimed = true;
        next.xp += found.reward;
        next.gold += Math.round(found.reward / 5);
        const after = levelInfo(next.xp).level;
        for (let l = before + 1; l <= after; l++) {
          next.gold += 50 + l * 5;
          if (l % 5 === 0) next.gems += 2;
        }
        if (after > before) setTimeout(() => setLevelUp(after), 250);
      }
    });
    tone("quest");
    notify(`Quest complete! +${q.reward} XP`);
  };
  const buy = (id: string) => {
    const item = [...shopItems, ...bossRewards].find((x) => x.id === id);
    if (!item) return;
    if (p.owned.includes(id)) {
      const unequip = p.equipped[item.category] === id;
      change((n) => {
        if (unequip) {
          if (item.category === "theme") n.equipped.theme = "theme-midnight";
          else delete n.equipped[item.category];
        } else n.equipped[item.category] = id;
      });
      if (item.category === "theme")
        setSettings((v) => ({ ...v, theme: unequip ? "Midnight" : item.name }));
      notify(`${item.name} ${unequip ? "unequipped" : "equipped"}`);
      return;
    }
    if (p[item.currency] < item.price) {
      notify(`Need ${item.price} ${item.currency}`);
      return;
    }
    change((n) => {
      n[item.currency] -= item.price;
      n.owned.push(id);
      n.equipped[item.category] = id;
    });
    if (item.category === "theme")
      setSettings((s) => ({ ...s, theme: item.name }));
    tone("buy");
    notify(`${item.name} unlocked`);
  };
  const replaySession = async (session: Session, download = false) => {
    const blob = session.recordingId
      ? await getRecording(session.recordingId)
      : undefined;
    if (!blob) {
      notify("No recording was stored for this session");
      return;
    }
    const url = URL.createObjectURL(blob);
    if (download) {
      const link = document.createElement("a");
      link.href = url;
      link.download = `morse-${session.id}.${blob.type.includes("mp4") ? "mp4" : "webm"}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    }
  };
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));
  const sectionTitle = (label: string, detail?: string) => (
    <div className="section-head">
      <h2>{label}</h2>
      {detail && <span className="muted">{detail}</span>}
    </div>
  );
  const questCard = (q: Quest) => (
    <div className="quest-card" key={q.id}>
      <div className="quest-icon">
        <Target size={19} />
      </div>
      <div className="quest-main">
        <strong>{q.label}</strong>
        <small>
          {Math.min(q.progress, q.target)} / {q.target}
        </small>
        <div className="progress">
          <div style={{ width: `${(100 * q.progress) / q.target}%` }} />
        </div>
      </div>
      <button
        className={`quest-reward ${q.progress >= q.target && !q.claimed ? "ready" : ""}`}
        onClick={() => claimQuest(q)}
        disabled={q.claimed || q.progress < q.target}
      >
        {q.claimed ? (
          <Check size={17} />
        ) : q.progress >= q.target ? (
          "Claim"
        ) : (
          `+${q.reward} XP`
        )}
      </button>
    </div>
  );
  const home = (
    <div className="page-grid">
      <div className="main-column">
        <div className="hero card">
          <div>
            <div className="eyebrow">YOUR SIGNAL STARTS HERE</div>
            <h2>Welcome back, {p.name}.</h2>
            <p>
              Every transmission takes you closer to mastery. Your next
              adventure is ready.
            </p>
            <button
              className="btn primary"
              onClick={() =>
                startMode(
                  "Adventure",
                  Math.max(
                    (activeWorld - 1) * 25 + 1,
                    Array.from(
                      { length: 25 },
                      (_, i) => (activeWorld - 1) * 25 + i + 1,
                    ).find((id) => !p.campaign[id]) ||
                      (activeWorld - 1) * 25 + 25,
                  ),
                  campaignTarget(
                    activeWorld,
                    Math.max(
                      1,
                      Array.from({ length: 25 }, (_, i) => i + 1).find(
                        (i) => !p.campaign[(activeWorld - 1) * 25 + i],
                      ) || 25,
                    ),
                  ),
                )
              }
            >
              Continue adventure <ChevronRight size={18} />
            </button>
          </div>
          <div className="hero-orbit">
            <div className="orbit-ring">
              <span>⌁</span>
            </div>
            <small>LVL {level.level} OPERATOR</small>
          </div>
        </div>
        <div className="summary-grid">
          <Card className="stat-card">
            <div className="stat-icon cyan">
              <Target />
            </div>
            <small>Transmission accuracy</small>
            <strong>
              {p.stats.chars
                ? Math.round((p.stats.correct / (p.stats.attempted || 1)) * 100)
                : 0}
              %
            </strong>
            <span>Lifetime performance</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-icon purple">
              <Radio />
            </div>
            <small>Personal best</small>
            <strong>
              {p.bestWpm} <em>WPM</em>
            </strong>
            <span>Accurate speed</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-icon gold">
              <Flame />
            </div>
            <small>Perfect streak</small>
            <strong>{p.bestCombo}</strong>
            <span>Longest combo</span>
          </Card>
        </div>
        <Card>
          {sectionTitle(
            "Continue your journey",
            `${completed} of 300 levels completed`,
          )}
          <div className="journey">
            <div className="world-glyph">{worlds[activeWorld - 1].symbol}</div>
            <div>
              <div className="eyebrow">WORLD {activeWorld} / 12</div>
              <h3>{worlds[activeWorld - 1].name}</h3>
              <p>{worlds[activeWorld - 1].description}</p>
              <div className="progress">
                <div style={{ width: `${(completed % 25) * 4}%` }} />
              </div>
              <small>{completed % 25} / 25 missions complete</small>
            </div>
            <button className="circle-btn" onClick={() => go("Adventure")}>
              <ChevronRight />
            </button>
          </div>
        </Card>
        <Card>
          {sectionTitle("Weekly activity", "Last seven days")}
          <ActivityChart p={p} />
        </Card>
        <div className="two-col">
          <Card>
            {sectionTitle("Recommended practice")}
            <p className="muted">
              {p.stats.chars < 50
                ? "Build your foundation with short, clear signals."
                : "Focus on the letters that need a little more attention."}
            </p>
            <button
              className="btn secondary"
              onClick={() =>
                startMode(
                  p.stats.chars < 50 ? "Random Letters" : "Difficult Letters",
                )
              }
            >
              Quick practice <ChevronRight size={16} />
            </button>
          </Card>
          <Card>
            {sectionTitle("Recent achievement")}
            <div className="achievement-preview">
              <div className="achievement-icon">
                {p.achievements.length ? "★" : "✦"}
              </div>
              <div>
                <strong>
                  {p.achievements.length
                    ? achievements.find((a) => a.id === p.achievements.at(-1))
                        ?.name
                    : "Your first signal awaits"}
                </strong>
                <small>
                  {p.achievements.length
                    ? "Keep your momentum going"
                    : "Transmit a message to begin earning badges"}
                </small>
              </div>
            </div>
          </Card>
        </div>
      </div>
      <div className="side-column">
        <Card className="daily-chest">
          <div className="eyebrow">DAILY DROP</div>
          <div className="chest-art">▣</div>
          <h3>Daily reward chest</h3>
          <p>Open once each day for a fresh boost.</p>
          <button
            className="btn gold-btn"
            disabled={p.claimedChest === date()}
            onClick={() => {
              change((n) => {
                n.gold += 75;
                n.gems += 1;
                n.claimedChest = date();
              });
              tone("chest");
              notify("+75 gold and +1 gem");
            }}
          >
            {p.claimedChest === date() ? "Collected today" : "Open chest"}
          </button>
        </Card>
        <Card>
          {sectionTitle("Daily quests", "Resets at midnight UTC")}
          {p.quests.slice(0, 3).map(questCard)}
          <button className="text-btn" onClick={() => go("Daily Quests")}>
            View all quests <ChevronRight size={15} />
          </button>
        </Card>
        <Card>
          <div className="quick-box">
            <div className="quick-icon">
              <Play />
            </div>
            <div>
              <strong>Ready for a quick round?</strong>
              <small>Jump straight into sentence practice.</small>
            </div>
          </div>
          <button
            className="btn primary full"
            onClick={() => startMode("Sentence Practice")}
          >
            Quick practice
          </button>
        </Card>
      </div>
    </div>
  );
  const adventure = (
    <div>
      <div className="adventure-intro card">
        <div>
          <div className="eyebrow">300 MISSIONS · 12 WORLDS</div>
          <h2>The adventure map</h2>
          <p>
            Follow the signal through every world. Earn up to three stars and a
            golden crown for a flawless transmission.
          </p>
        </div>
        <button
          className="btn secondary"
          onClick={() =>
            startMode(
              "Placement Test",
              undefined,
              "THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG",
            )
          }
        >
          Take placement test
        </button>
      </div>
      <div className="world-tabs">
        {worlds.map((w) => (
          <button
            key={w.id}
            className={selectedWorld === w.id ? "selected" : ""}
            onClick={() => setSelectedWorld(w.id)}
          >
            <span>{w.symbol}</span>
            {w.id}. {w.name}
          </button>
        ))}
      </div>
      <div className={`world-banner card world-${selectedWorld}`}>
        <div className="world-number">{worlds[selectedWorld - 1].symbol}</div>
        <div>
          <div className="eyebrow">WORLD {selectedWorld}</div>
          <h2>{worlds[selectedWorld - 1].name}</h2>
          <p>{worlds[selectedWorld - 1].description}</p>
        </div>
        <span>
          {Array.from(
            { length: 25 },
            (_, i) => p.campaign[(selectedWorld - 1) * 25 + i + 1]?.stars || 0,
          ).reduce((a, b) => a + b, 0)}{" "}
          / 75 ★
        </span>
      </div>
      <div className="map-path">
        {Array.from({ length: 25 }, (_, i) => {
          const id = (selectedWorld - 1) * 25 + i + 1,
            done = p.campaign[id],
            locked =
              id > ((p.unlockedWorld || 1) - 1) * 25 + 1 && !p.campaign[id - 1],
            special = (i + 1) % 5 === 0,
            boss = i + 1 === 25;
          return (
            <button
              key={id}
              className={`level-node ${done ? "done" : ""} ${locked ? "locked" : ""} ${special ? "special" : ""} ${boss ? "boss" : ""}`}
              style={{ marginLeft: `${(Math.sin(i * 1.5) + 1) * 22}%` }}
              disabled={locked}
              onClick={() =>
                startMode("Adventure", id, campaignTarget(selectedWorld, i + 1))
              }
            >
              <span className="node-icon">
                {locked ? (
                  <LockKeyhole size={17} />
                ) : boss ? (
                  "♛"
                ) : special ? (
                  "◆"
                ) : (
                  i + 1
                )}
              </span>
              <span>LEVEL {i + 1}</span>
              <small>
                {done
                  ? `${done.crown ? "♛ " : ""}${"★".repeat(done.stars)}`
                  : boss
                    ? "BOSS"
                    : special
                      ? "CHALLENGE"
                      : "TRANSMIT"}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
  const modes = [
    ["Random Letters", "Sharpen one character at a time", "A"],
    ["Random Words", "Build clear, confident words", "▤"],
    ["Sentence Practice", "Transmit natural messages", "✉"],
    ["Endless Mode", "Keep the signals flowing", "∞"],
    ["Time Attack", "Race the clock", "◷"],
    ["Perfect Run", "Stop at the first error", "◎"],
    ["Survival", "Three lives. Keep transmitting.", "♥"],
    ["Speed Climb", "Step up your physical keyer", "ϟ"],
    ["Numbers Only", "Master every digit", "123"],
    ["Difficult Letters", "Train your weak spots", "◇"],
    ["Custom Text", "Transmit your own message", "✎"],
    ["Free Transmission", "Open channel, no target", "⌁"],
    ["Blind Mode", "Reveal decoding at the end", "◉"],
    ["Receiving Practice", "Listen and type what you hear", "♫"],
    ["Keyboard Mode", "Use a keyboard as a key", "⌨"],
    ["Touchscreen Mode", "Tap a mobile paddle", "☝"],
  ];
  const practice = (
    <div>
      <div className="practice-intro card">
        <div>
          <div className="eyebrow">YOUR TRAINING DECK</div>
          <h2>Choose your frequency.</h2>
          <p>Every mode uses the same real decoder and tracks your progress.</p>
        </div>
        <div className="practice-options">
          <label>
            Sentence length{" "}
            <select value={length} onChange={(e) => setLength(e.target.value)}>
              {[
                "Very short",
                "Short",
                "Medium",
                "Long",
                "Paragraph",
                "Random",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Word length{" "}
            <select
              value={wordLength}
              onChange={(e) => setWordLength(Number(e.target.value))}
            >
              {[3, 4, 5, 6, 7, 8].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Word difficulty{" "}
            <select
              value={settings.wordDifficulty}
              onChange={(e) => update("wordDifficulty", e.target.value)}
            >
              {["Common", "Intermediate", "Advanced"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Time attack{" "}
            <select
              value={timeLimit}
              onChange={(e) => setTimeLimit(Number(e.target.value))}
            >
              {[30, 60, 180, 300].map((x) => (
                <option key={x} value={x}>
                  {x < 60
                    ? `${x} seconds`
                    : `${x / 60} minute${x > 60 ? "s" : ""}`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="mode-grid">
        {modes.map(([name, description, icon]) => (
          <button
            className="mode-card card"
            key={name}
            onClick={() => {
              if (name === "Custom Text" && !custom.trim()) {
                notify("Enter custom text below first");
                return;
              }
              startMode(name);
            }}
          >
            <span className="mode-icon">{icon}</span>
            <strong>{name}</strong>
            <small>{description}</small>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
      <Card className="custom-card">
        <h3>Custom word list</h3>
        <p className="muted">
          Add words separated by spaces or new lines. Random Words will draw
          from this list.
        </p>
        <textarea
          value={settings.customWordList}
          onChange={(e) => update("customWordList", e.target.value)}
          placeholder="ALPHA BRAVO CHARLIE…"
        />
        <h3>Custom transmission</h3>
        <textarea
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Paste a message to practice transmitting…"
        />
        <button
          className="btn primary"
          onClick={() => startMode("Custom Text")}
        >
          Start custom text
        </button>
      </Card>
    </div>
  );
  const quests = (
    <div>
      <div className="quest-hero card">
        <div className="quest-hero-icon">
          <Gift size={42} />
        </div>
        <div>
          <div className="eyebrow">MISSIONS RESET AUTOMATICALLY</div>
          <h2>Every signal counts.</h2>
          <p>
            Complete quests to earn XP and gold. Finish all five daily quests to
            claim a bonus chest.
          </p>
        </div>
      </div>
      <div className="two-col quests-columns">
        <Card>
          {sectionTitle("Daily quests", "Five fresh goals each day")}
          <QuestCountdown weekly={false} />
          {p.quests.map(questCard)}
          <button
            className="btn gold-btn full"
            disabled={
              !p.quests.every((q) => q.claimed) ||
              p.dailyBonusClaimed === date()
            }
            onClick={() => {
              change((n) => {
                n.gold += 250;
                n.gems += 5;
                n.dailyBonusClaimed = date();
              });
              tone("chest");
              notify("Daily chest: +250 gold, +5 gems");
            }}
          >
            Claim daily completion chest
          </button>
        </Card>
        <Card>
          {sectionTitle("Weekly quests", "Three larger goals")}
          <QuestCountdown weekly />
          {p.weekly.map(questCard)}
          <div className="quest-note">
            <Clock3 size={17} /> New weekly missions arrive automatically.
          </div>
        </Card>
      </div>
    </div>
  );
  const achievementsPage = (
    <div>
      <div className="section-head">
        <div>
          <div className="eyebrow">YOUR LEGACY</div>
          <h2>Achievements</h2>
        </div>
        <span className="muted">
          {p.achievements.length} / {achievements.length} unlocked
        </span>
      </div>
      <input
        className="text-input"
        placeholder="Search achievements"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="achievement-grid">
        {achievements
          .filter((a) =>
            `${a.name} ${a.description}`
              .toLowerCase()
              .includes(search.toLowerCase()),
          )
          .map((a) => (
            <div
              className={`achievement-card card ${p.achievements.includes(a.id) ? "unlocked" : "dim"} ${a.rarity}`}
              key={a.id}
            >
              <div className="achievement-icon">{a.icon}</div>
              <div>
                <small className="rarity">{a.rarity}</small>
                <strong>{a.name}</strong>
                <p>{a.description}</p>
                <div className="progress">
                  <div
                    style={{
                      width: `${Math.min(100, (100 * achievementValue(p, a.metric)) / a.threshold)}%`,
                    }}
                  />
                </div>
                <small>
                  {Math.min(achievementValue(p, a.metric), a.threshold)} /{" "}
                  {a.threshold} · +{a.reward} gold
                </small>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
  const shop = (
    <div>
      <div className="shop-hero card">
        <div>
          <div className="eyebrow">THE OPERATOR'S VAULT</div>
          <h2>Make the signal yours.</h2>
          <p>
            Every cosmetic can be earned through play. No real money purchases.
          </p>
        </div>
        <div className="shop-balance">
          <Coins />
          {format(p.gold)} <Gem />
          {format(p.gems)}
        </div>
      </div>
      <div className="filter-tabs">
        {shopCategories.map((c) => (
          <button
            key={c}
            className={shopCategory === c ? "selected" : ""}
            onClick={() => setShopCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="shop-grid">
        {[...shopItems, ...bossRewards.filter((i) => p.owned.includes(i.id))]
          .filter((x) => x.category === shopCategory)
          .map((item) => (
            <Card key={item.id} className={`shop-card ${item.rarity}`}>
              <button
                className="shop-preview"
                onClick={() => setSelectedItem(item.id)}
                aria-label={`Preview ${item.name}`}
              >
                {item.icon}
              </button>
              <small className="rarity">{item.rarity}</small>
              <strong>{item.name}</strong>
              <button className="btn small" onClick={() => buy(item.id)}>
                {p.equipped[item.category] === item.id
                  ? "Unequip"
                  : p.owned.includes(item.id)
                    ? "Equip"
                    : `${item.price} ${item.currency}`}
              </button>
            </Card>
          ))}
      </div>
      {selectedItem && (
        <div className="modal-backdrop" onClick={() => setSelectedItem(null)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setSelectedItem(null)}
            >
              <X />
            </button>
            <div className="preview-large">
              {
                [...shopItems, ...bossRewards].find(
                  (i) => i.id === selectedItem,
                )?.icon
              }
            </div>
            <h2>
              {
                [...shopItems, ...bossRewards].find(
                  (i) => i.id === selectedItem,
                )?.name
              }
            </h2>
            <p>Preview this cosmetic in your collection.</p>
            <button
              className="btn primary"
              onClick={() => {
                buy(selectedItem);
                setSelectedItem(null);
              }}
            >
              Unlock or equip
            </button>
          </div>
        </div>
      )}
    </div>
  );
  const sessionsWithTiming = p.sessions.filter((s) => s.dotMs);
  const avgMetric = (fn: (s: Session) => number) =>
    sessionsWithTiming.length
      ? Math.round(
          sessionsWithTiming.reduce((a, s) => a + fn(s), 0) /
            sessionsWithTiming.length,
        )
      : 0;
  const commonMistakes = Object.entries(p.stats.letters)
    .map(([letter, v]) => ({
      letter,
      errors: v.attempts - v.correct,
      accuracy: Math.round((v.correct / v.attempts) * 100),
    }))
    .filter((x) => x.errors)
    .sort((a, b) => b.errors - a.errors)
    .slice(0, 5);
  const stats = (
    <div>
      <div className="stats-cards">
        {[
          ["Lifetime XP", p.xp],
          ["Practice time", `${Math.round(p.stats.practiceSeconds / 60)} min`],
          ["Characters sent", p.stats.chars],
          ["Correct characters", p.stats.correct],
          ["Total mistakes", p.stats.mistakes || 0],
          ["Words transmitted", p.stats.words],
          ["Sentences", p.stats.sentences],
          ["Campaign levels", completed],
          ["Best WPM", p.bestWpm],
          ["Best streak", p.bestCombo],
          [
            "Lifetime accuracy",
            `${p.stats.chars ? Math.round((p.stats.correct / (p.stats.attempted || 1)) * 100) : 0}%`,
          ],
          [
            "Campaign stars",
            Object.values(p.campaign).reduce((a, x) => a + x.stars, 0),
          ],
          [
            "Average WPM",
            p.sessions.length
              ? Math.round(
                  p.sessions.reduce((a, s) => a + s.wpm, 0) / p.sessions.length,
                )
              : 0,
          ],
          ["Average dot", `${avgMetric((s) => s.dotMs || 0)} ms`],
          ["Average dash", `${avgMetric((s) => s.dashMs || 0)} ms`],
          [
            "Timing consistency",
            `${avgMetric((s) => s.timingConsistency || 0)}%`,
          ],
          [
            "Word spacing",
            `${p.sessions.length ? Math.round(p.sessions.reduce((a, s) => a + s.spacing, 0) / p.sessions.length) : 0}%`,
          ],
        ].map(([label, value]) => (
          <Card className="metric" key={label}>
            <small>{label}</small>
            <strong>{typeof value === "number" ? format(value) : value}</strong>
          </Card>
        ))}
      </div>
      <Card>
        {sectionTitle("Activity", "Practice sessions by day")}
        <ActivityChart p={p} />
      </Card>
      <Card className="monthly-card">
        {sectionTitle("Monthly improvement", "Average accuracy by week")}
        <MonthlyChart p={p} />
      </Card>
      <div className="two-col">
        <Card>
          {sectionTitle("Signal calendar", "Last 84 days")}
          <div className="heatmap">
            {Array.from({ length: 84 }, (_, i) => {
              const day = new Date(Date.now() - (83 - i) * 86400000)
                  .toISOString()
                  .slice(0, 10),
                count = p.sessions.filter((s) => s.date.startsWith(day)).length;
              return (
                <span
                  title={`${day}: ${count} sessions`}
                  key={day}
                  style={{
                    opacity: count ? Math.min(1, 0.25 + count * 0.22) : 0.13,
                  }}
                />
              );
            })}
          </div>
        </Card>
        <Card>
          {sectionTitle("Letter accuracy", "Tap a letter to inspect")}
          <div className="alphabet-grid">
            {"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split("").map((c) => {
              const x = p.stats.letters[c],
                acc = x ? x.correct / x.attempts : 0;
              return (
                <button
                  key={c}
                  className={
                    x ? (acc > 0.9 ? "good" : acc > 0.7 ? "okay" : "weak") : ""
                  }
                  onClick={() => setFocusLetter(c)}
                >
                  {c}
                </button>
              );
            })}
          </div>
          {focusLetter && (
            <div className="letter-detail">
              <strong>
                {focusLetter} <code>{MORSE[focusLetter]}</code>
              </strong>
              <span>
                {p.stats.letters[focusLetter]?.correct || 0} /{" "}
                {p.stats.letters[focusLetter]?.attempts || 0} correct
              </span>
              <button
                className="btn small"
                onClick={() =>
                  startMode("Difficult Letters", undefined, focusLetter)
                }
              >
                Practice {focusLetter}
              </button>
            </div>
          )}
        </Card>
      </div>
      <Card className="mistake-card">
        {sectionTitle(
          "Practice recommendations",
          "Based on your actual errors",
        )}
        {commonMistakes.length ? (
          commonMistakes.map((x) => (
            <button
              className="mistake-row"
              key={x.letter}
              onClick={() =>
                startMode("Difficult Letters", undefined, x.letter)
              }
            >
              <strong>
                {x.letter} <code>{MORSE[x.letter]}</code>
              </strong>
              <span>
                {x.errors} errors · {x.accuracy}% accurate
              </span>
              <ChevronRight size={16} />
            </button>
          ))
        ) : (
          <p className="muted">
            Transmit a few messages to see personalized recommendations.
          </p>
        )}
      </Card>
      <Card className="mistake-card">
        {sectionTitle("Session history", "Your recent transmissions")}
        {p.sessions.length ? (
          p.sessions.slice(0, 12).map((session) => (
            <div className="session-row" key={session.id}>
              <div>
                <strong>{session.mode}</strong>
                <small>
                  {new Date(session.date).toLocaleString()} · {session.accuracy}
                  % accuracy · +{session.xp} XP
                </small>
              </div>
              <span>{session.actual || "No text decoded"}</span>
              {session.recordingId && (
                <button
                  className="icon-btn"
                  aria-label="Replay recording"
                  onClick={() => void replaySession(session)}
                >
                  <Play size={16} />
                </button>
              )}
              {session.recordingId && (
                <button
                  className="icon-btn"
                  aria-label="Download recording"
                  onClick={() => void replaySession(session, true)}
                >
                  <Download size={16} />
                </button>
              )}
            </div>
          ))
        ) : (
          <p className="muted">
            Your transmissions will appear here after your first session.
          </p>
        )}
      </Card>
    </div>
  );
  const leaderboards = (
    <div>
      <Card className="leaderboard-card">
        <div className="section-head">
          <div>
            <div className="eyebrow">OPERATOR RECORDS</div>
            <h2>{cloud ? "Global leaderboards" : "Local personal records"}</h2>
          </div>
          <span className="muted">
            {cloud ? "Live accounts" : "Cloud backend not configured"}
          </span>
        </div>
        <div className="filter-tabs">
          {[
            ["xp", "Total XP"],
            ["wpm", "Highest WPM"],
            ["combo", "Perfect streak"],
            ["stars", "Campaign stars"],
            ["weekly", "Weekly XP"],
            ["chars", "Characters"],
          ].map(([v, label]) => (
            <button
              className={lbSort === v ? "selected" : ""}
              onClick={() => setLbSort(v)}
              key={v}
            >
              {label}
            </button>
          ))}
        </div>
        {cloud ? (
          lbLoading ? (
            <p>Loading leaderboard…</p>
          ) : lbRows.length ? (
            <div className="leader-list">
              {lbRows.map((row, i) => (
                <div key={i}>
                  <b>#{i + 1}</b>
                  <span>{String(row.username)}</span>
                  <strong>
                    {format(
                      Number(
                        row[
                          (
                            {
                              xp: "total_xp",
                              wpm: "best_wpm",
                              combo: "best_combo",
                              stars: "stars",
                              weekly: "weekly_xp",
                              chars: "characters",
                            } as Record<string, string>
                          )[lbSort]
                        ] || 0,
                      ),
                    )}
                  </strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">No operators on this leaderboard yet.</p>
          )
        ) : (
          <div className="leader-list">
            <div>
              <b>#1</b>
              <span>
                {p.name} <small>YOU</small>
              </span>
              <strong>
                {format(
                  lbSort === "xp"
                    ? p.xp
                    : lbSort === "wpm"
                      ? p.bestWpm
                      : lbSort === "combo"
                        ? p.bestCombo
                        : lbSort === "stars"
                          ? Object.values(p.campaign).reduce(
                              (a, x) => a + x.stars,
                              0,
                            )
                          : lbSort === "weekly"
                            ? p.sessions
                                .filter(
                                  (s) =>
                                    Date.now() - Date.parse(s.date) <
                                    7 * 86400000,
                                )
                                .reduce((a, s) => a + s.xp, 0)
                            : p.stats.chars,
                )}
              </strong>
            </div>
          </div>
        )}
      </Card>
      <Card>
        <h3>Your profile</h3>
        <div className="profile-row">
          <div className="avatar big">
            {shopItems.find((i) => i.id === p.equipped.avatar)?.icon ||
              p.avatar}
          </div>
          <div>
            <strong>{p.name}</strong>
            <small>
              {rankFor(level.level)} · Level {level.level}
            </small>
          </div>
        </div>
        <p className="muted">
          {p.achievements.length} achievements · {completed} campaign levels
        </p>
        <div className="profile-highlights">
          <div>
            <small>Favorite mode</small>
            <strong>
              {Object.entries(
                p.sessions.reduce(
                  (counts, session) => ({
                    ...counts,
                    [session.mode]: (counts[session.mode] || 0) + 1,
                  }),
                  {} as Record<string, number>,
                ),
              ).sort((a, b) => b[1] - a[1])[0]?.[0] || "No sessions yet"}
            </strong>
          </div>
          <div>
            <small>Best speed</small>
            <strong>{p.bestWpm} WPM</strong>
          </div>
          <div>
            <small>Longest combo</small>
            <strong>{p.bestCombo}</strong>
          </div>
        </div>
        <div className="showcase">
          {p.achievements.slice(-3).map((id) => {
            const achievement = achievements.find((a) => a.id === id);
            return achievement ? (
              <span title={achievement.name} key={id}>
                {achievement.icon}
              </span>
            ) : null;
          })}
        </div>
      </Card>
    </div>
  );
  const settingsPage = (
    <div className="settings-grid">
      <Card>
        <h3>
          <MicIcon /> Decoder & microphone
        </h3>
        <div className="settings-list">
          <label>
            Input device
            <select
              value={settings.deviceId}
              onChange={(e) => update("deviceId", e.target.value)}
            >
              <option value="">System default</option>
              {deviceList.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Microphone ${d.deviceId.slice(0, 5)}`}
                </option>
              ))}
            </select>
          </label>
          <label>
            Frequency <span>{settings.frequency} Hz</span>
            <input
              type="range"
              min="200"
              max="2000"
              step="10"
              value={settings.frequency}
              onChange={(e) => update("frequency", +e.target.value)}
            />
          </label>
          <Toggle
            label="Auto detect frequency"
            value={settings.autoFrequency}
            onChange={(v) => update("autoFrequency", v)}
          />
          <label>
            Sensitivity <span>{settings.sensitivity.toFixed(1)}×</span>
            <input
              type="range"
              min="1.1"
              max="6"
              step=".1"
              value={settings.sensitivity}
              onChange={(e) => update("sensitivity", +e.target.value)}
            />
          </label>
          <label>
            Noise threshold <span>{settings.noiseThreshold.toFixed(3)}</span>
            <input
              type="range"
              min=".001"
              max=".05"
              step=".001"
              value={settings.noiseThreshold}
              onChange={(e) => update("noiseThreshold", +e.target.value)}
            />
          </label>
          <Calibration
            settings={settings}
            onSave={(values) => setSettings((v) => ({ ...v, ...values }))}
          />
        </div>
      </Card>
      <Card>
        <h3>
          <Radio size={18} /> Timing & play
        </h3>
        <div className="settings-list">
          <label>
            Keyer speed <span>{settings.wpm} WPM</span>
            <input
              type="range"
              min="5"
              max="60"
              value={settings.wpm}
              onChange={(e) => update("wpm", +e.target.value)}
            />
            <div className="presets">
              {[15, 19, 20, 25, 27, 30, 35].map((v) => (
                <button key={v} onClick={() => update("wpm", v)}>
                  {v}
                </button>
              ))}
            </div>
          </label>
          <Toggle
            label="Auto detect speed"
            value={settings.autoWpm}
            onChange={(v) => update("autoWpm", v)}
          />
          <label>
            Timing tolerance{" "}
            <span>{Math.round(settings.tolerance * 100)}%</span>
            <input
              type="range"
              min=".1"
              max=".8"
              step=".05"
              value={settings.tolerance}
              onChange={(e) => update("tolerance", +e.target.value)}
            />
          </label>
          <label>
            Farnsworth spacing <span>{settings.farnsworth.toFixed(1)}×</span>
            <input
              type="range"
              min="1"
              max="3"
              step=".1"
              value={settings.farnsworth}
              onChange={(e) => update("farnsworth", +e.target.value)}
            />
          </label>
          <label>
            Character spacing <span>{settings.charSpacing.toFixed(1)}×</span>
            <input
              type="range"
              min=".8"
              max="2"
              step=".1"
              value={settings.charSpacing}
              onChange={(e) => update("charSpacing", +e.target.value)}
            />
          </label>
          <label>
            Word spacing <span>{settings.wordSpacing.toFixed(1)}×</span>
            <input
              type="range"
              min=".8"
              max="2"
              step=".1"
              value={settings.wordSpacing}
              onChange={(e) => update("wordSpacing", +e.target.value)}
            />
          </label>
          <Toggle
            label="Auto advance challenges"
            value={settings.autoAdvance}
            onChange={(v) => update("autoAdvance", v)}
          />
          <Toggle
            label="Show live decoding"
            value={settings.showDecoded}
            onChange={(v) => update("showDecoded", v)}
          />
          <Toggle
            label="Morse hints"
            value={settings.hints}
            onChange={(v) => update("hints", v)}
          />
        </div>
      </Card>
      <Card>
        <h3>
          <SettingsIcon size={18} /> Appearance & audio
        </h3>
        <div className="settings-list">
          <label>
            Theme
            <select
              value={settings.theme}
              onChange={(e) => update("theme", e.target.value)}
            >
              {shopItems
                .filter((i) => i.category === "theme" && p.owned.includes(i.id))
                .map((i) => (
                  <option key={i.id}>{i.name}</option>
                ))}
            </select>
          </label>
          <Toggle
            label="Sound effects"
            value={settings.sound}
            onChange={(v) => update("sound", v)}
          />
          <label>
            Sound volume <span>{Math.round(settings.volume * 100)}%</span>
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={settings.volume}
              onChange={(e) => update("volume", +e.target.value)}
            />
          </label>
          <label>
            Receiving Morse volume{" "}
            <span>{Math.round(settings.receiveVolume * 100)}%</span>
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={settings.receiveVolume}
              onChange={(e) => update("receiveVolume", +e.target.value)}
            />
          </label>
          <Toggle
            label="Reduced motion"
            value={settings.reducedMotion}
            onChange={(v) => update("reducedMotion", v)}
          />
          <label>
            Font size <span>{settings.fontSize}px</span>
            <input
              type="range"
              min="14"
              max="20"
              value={settings.fontSize}
              onChange={(e) => update("fontSize", +e.target.value)}
            />
          </label>
          <Toggle
            label="Store recordings on this device"
            value={settings.storeRecordings}
            onChange={(v) => update("storeRecordings", v)}
          />
          <button
            className="btn"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            Toggle fullscreen
          </button>
        </div>
      </Card>
      <Card>
        <h3>
          <UserRound size={18} /> Profile & data
        </h3>
        <div className="settings-list">
          <label>
            Operator name
            <input
              value={p.name}
              onChange={(e) =>
                change((n) => {
                  n.name = e.target.value.slice(0, 24);
                })
              }
            />
          </label>
          <label>
            Avatar
            <select
              value={p.avatar}
              onChange={(e) =>
                change((n) => {
                  n.avatar = e.target.value;
                })
              }
            >
              {["✦", "◉", "⌁", "☄", "ϟ", "♛"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Dot keyboard key
            <input
              value={settings.keyDot}
              readOnly
              title="Focus this field and press a key"
              onKeyDown={(e) => {
                if (e.code === "Tab") return;
                e.preventDefault();
                if (e.code !== settings.keyDash) update("keyDot", e.code);
              }}
            />
          </label>
          <label>
            Dash keyboard key
            <input
              value={settings.keyDash}
              readOnly
              title="Focus this field and press a key"
              onKeyDown={(e) => {
                if (e.code === "Tab") return;
                e.preventDefault();
                if (e.code !== settings.keyDot) update("keyDash", e.code);
              }}
            />
          </label>
          <button className="btn" onClick={() => exportData(p)}>
            <Download size={16} /> Export backup
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Import backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                try {
                  setP(await importData(f));
                  setSettings(loadSettings());
                  notify("Backup restored");
                } catch (err) {
                  notify(String(err));
                }
            }}
          />
          <button
            className="btn danger"
            onClick={() => {
              if (
                confirm(
                  "Reset all local progress and recordings? This cannot be undone.",
                )
              ) {
                void clearLocalData()
                  .then(() => {
                    setP(refreshQuests(initialPlayer()));
                    notify("Progress and recordings reset");
                  })
                  .catch((e) => notify(String(e)));
              }
            }}
          >
            <Trash2 size={16} /> Reset progress
          </button>
        </div>
      </Card>
      <Card className="cloud-card">
        <h3>
          <Cloud size={18} /> Cloud account
        </h3>
        {cloud ? (
          <>
            <p className="muted">
              Optional account sync through your configured Supabase project.
            </p>
            <input
              placeholder="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button
              className="btn primary"
              onClick={async () => {
                try {
                  await signIn(email);
                  setAccountMessage("Check your email for a sign-in link.");
                } catch (e) {
                  setAccountMessage(String(e));
                }
              }}
            >
              Email sign-in link
            </button>
            <button
              className="btn"
              onClick={async () => {
                try {
                  const saved = await loadCloud();
                  if (saved) {
                    setP(saved);
                    setAccountMessage("Cloud progress loaded.");
                  } else setAccountMessage("No cloud save found.");
                } catch (e) {
                  setAccountMessage(String(e));
                }
              }}
            >
              Load cloud progress
            </button>
            <button
              className="btn"
              onClick={async () => {
                try {
                  await saveCloud(p);
                  setAccountMessage("Progress synced.");
                } catch (e) {
                  setAccountMessage(String(e));
                }
              }}
            >
              Save to cloud
            </button>
            <p>{accountMessage}</p>
          </>
        ) : (
          <p className="muted">
            Guest play is active. Set VITE_SUPABASE_URL and
            VITE_SUPABASE_ANON_KEY to enable accounts and global leaderboards.
          </p>
        )}
      </Card>
    </div>
  );
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">⌁</div>
          <div>
            <strong>MORSE</strong>
            <span>ODYSSEY</span>
          </div>
        </div>
        <div className="nav-caption">COMMAND CENTER</div>
        <nav>
          {pages.map((item, i) => {
            const Icon = nav[i];
            return (
              <button
                key={item}
                className={page === item ? "active" : ""}
                onClick={() => go(item)}
              >
                <Icon size={19} />
                <span>{item}</span>
                {item === "Daily Quests" &&
                  p.quests.some(
                    (q) => q.progress >= q.target && !q.claimed,
                  ) && <i />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="rank-card">
            <span>{rankBadgeFor(level.level)}</span>
            <small>CURRENT RANK</small>
            <strong>{rankFor(level.level)}</strong>
            <div className="progress">
              <div
                style={{ width: `${(100 * level.within) / level.needed}%` }}
              />
            </div>
            <small>
              {level.within} / {level.needed} XP
            </small>
          </div>
          <div className="sidebar-footer">⌁ YOUR SIGNAL. YOUR STORY.</div>
        </div>
      </aside>
      {mobileMenu && (
        <div className="mobile-scrim" onClick={() => setMobileMenu(false)} />
      )}
      <main className="main">
        <button
          className="mobile-menu"
          onClick={() => setMobileMenu(true)}
          aria-label="Open menu"
        >
          <Menu />
        </button>
        <Header p={p} page={page} setPage={go} />
        <div className="content">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${page}-${training ? "training" : ""}`}
              initial={settings.reducedMotion ? {} : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={settings.reducedMotion ? {} : { opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {training && ["Practice", "Adventure"].includes(page) ? (
                <Training
                  key={`${training.mode}-${training.target}-${round}`}
                  target={training.target}
                  mode={training.mode}
                  campaignId={training.campaignId}
                  settings={settings}
                  onFinish={finish}
                  onNext={nextChallenge}
                  onSkip={() => {
                    if (training.campaignId) {
                      setRound((r) => r + 1);
                      setLast(undefined);
                    } else nextChallenge();
                  }}
                  onSettings={() => go("Settings")}
                  lastSession={last}
                  timeLimit={timeLimit}
                  bossPhase={
                    training.campaignId && training.campaignId % 25 === 0
                      ? bossPhase
                      : undefined
                  }
                  initialCombo={p.combo}
                  bestCombo={p.bestCombo}
                  bestWpm={p.bestWpm}
                  questsReady={
                    [...p.quests, ...p.weekly].filter(
                      (q) => q.progress >= q.target && !q.claimed,
                    ).length
                  }
                />
              ) : page === "Home" ? (
                home
              ) : page === "Adventure" ? (
                adventure
              ) : page === "Practice" ? (
                practice
              ) : page === "Daily Quests" ? (
                quests
              ) : page === "Achievements" ? (
                achievementsPage
              ) : page === "Leaderboards" ? (
                leaderboards
              ) : page === "Shop" ? (
                shop
              ) : page === "Statistics" ? (
                stats
              ) : (
                settingsPage
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <nav className="mobile-bottom">
        {(
          [
            "Home",
            "Adventure",
            "Practice",
            "Daily Quests",
            "Settings",
          ] as Page[]
        ).map((x) => {
          const Icon = nav[pages.indexOf(x)];
          return (
            <button
              key={x}
              className={page === x ? "active" : ""}
              onClick={() => go(x)}
            >
              <Icon size={19} />
              <span>{x === "Daily Quests" ? "Quests" : x}</span>
            </button>
          );
        })}
      </nav>
      {notice && (
        <div className="toast">
          <Star size={18} />
          {notice}
        </div>
      )}
      {levelUp && (
        <div
          className="modal-backdrop level-overlay"
          onClick={() => setLevelUp(undefined)}
        >
          <div className="level-modal">
            <div className="level-particles" aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <span
                  key={i}
                  style={{
                    left: `${(i * 37) % 100}%`,
                    animationDelay: `${(i % 8) * 0.09}s`,
                    background:
                      i % 3 === 0
                        ? "#f7bd63"
                        : i % 3 === 1
                          ? "#48dbef"
                          : "#ad83ff",
                  }}
                />
              ))}
            </div>
            <div className="eyebrow">SIGNAL STRENGTH INCREASED</div>
            <div className="level-number">{levelUp}</div>
            <h2>LEVEL UP!</h2>
            <p>Keep the signal strong, operator.</p>
            <button
              className="btn gold-btn"
              onClick={() => setLevelUp(undefined)}
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      {label}
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="switch" />
    </label>
  );
}
function MicIcon() {
  return <Radio size={18} />;
}
function ActivityChart({ p }: { p: Player }) {
  const data = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000),
      day = d.toISOString().slice(0, 10);
    return {
      name: d.toLocaleDateString(undefined, { weekday: "short" }),
      xp: p.sessions
        .filter((s) => s.date.startsWith(day))
        .reduce((a, s) => a + s.xp, 0),
    };
  });
  return (
    <div className="activity-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="xpGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#48dbef" stopOpacity=".42" />
              <stop offset="100%" stopColor="#48dbef" stopOpacity="0" />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#1d3551"
            strokeDasharray="3 6"
          />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            stroke="#6e829c"
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            stroke="#6e829c"
            width={30}
          />
          <Tooltip
            contentStyle={{
              background: "#13243b",
              border: "1px solid #29435f",
              borderRadius: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="xp"
            stroke="#48dbef"
            strokeWidth={3}
            fill="url(#xpGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function MonthlyChart({ p }: { p: Player }) {
  const data = Array.from({ length: 4 }, (_, i) => {
    const start = Date.now() - (4 - i) * 7 * 86400000;
    const end = start + 7 * 86400000;
    const sessions = p.sessions.filter((s) => {
      const time = Date.parse(s.date);
      return time >= start && time < end && s.mode !== "Free Transmission";
    });
    return {
      name: `Week ${i + 1}`,
      accuracy: sessions.length
        ? Math.round(
            sessions.reduce((sum, s) => sum + s.accuracy, 0) / sessions.length,
          )
        : 0,
    };
  });
  return (
    <div className="activity-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <CartesianGrid
            vertical={false}
            stroke="#1d3551"
            strokeDasharray="3 6"
          />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            stroke="#6e829c"
          />
          <YAxis
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            stroke="#6e829c"
            width={30}
          />
          <Tooltip
            contentStyle={{
              background: "#13243b",
              border: "1px solid #29435f",
              borderRadius: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="accuracy"
            stroke="#ad83ff"
            strokeWidth={3}
            fill="#ad83ff"
            fillOpacity={0.16}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function QuestCountdown({ weekly }: { weekly: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const d = new Date(now);
  let target: number;
  if (weekly) {
    const days = (8 - d.getUTCDay()) % 7 || 7;
    target = Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + days,
    );
  } else
    target = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  const seconds = Math.max(0, Math.floor((target - now) / 1000));
  return (
    <div className="quest-countdown">
      <Clock3 size={14} /> Resets in {Math.floor(seconds / 86400)}d{" "}
      {Math.floor((seconds % 86400) / 3600)}h{" "}
      {Math.floor((seconds % 3600) / 60)}m
    </div>
  );
}
