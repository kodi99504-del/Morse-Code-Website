import { practiceEvents, practiceCue } from "./lib/practice";
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  RotateCcw,
  SkipForward,
  Download,
  Play,
  Volume2,
  Eye,
  EyeOff,
  Signal,
  AlertTriangle,
} from "lucide-react";
import { MicrophoneDecoder } from "./audio/microphone";
import {
  TimingDecoder,
  alignText,
  MORSE,
  type DecodeEvent,
  type KeyCue,
  type Measurement,
} from "./lib/morse";
import { getRecording, saveRecording } from "./lib/storage";
import { playMorse, playSound } from "./audio/sfx";
import type { Settings } from "./lib/settings";
import type { Session } from "./lib/progression";
type Props = {
  target: string;
  mode: string;
  settings: Settings;
  campaignId?: number;
  onFinish: (s: Session) => void;
  onNext: () => void;
  onSkip: () => void;
  onSettings: () => void;
  lastSession?: Session;
  timeLimit: number;
  bossPhase?: number;
  initialCombo: number;
  bestCombo: number;
  bestWpm: number;
  questsReady: number;
};
export default function Training({
  target,
  mode,
  settings,
  campaignId,
  onFinish,
  onNext,
  onSkip,
  onSettings,
  lastSession,
  timeLimit,
  bossPhase,
  initialCombo,
  bestCombo,
  bestWpm,
  questsReady,
}: Props) {
  const [starting, setStarting] = useState(false);
  const [cue, setCue] = useState<KeyCue>("letter");
  const targetRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"idle" | "listening" | "finished">(
      "idle",
    ),
    [input, setInput] = useState<"microphone" | "keyboard" | "touch">(
      mode === "Keyboard Mode"
        ? "keyboard"
        : mode === "Touchscreen Mode"
          ? "touch"
          : "microphone",
    ),
    [decoded, setDecoded] = useState(""),
    [raw, setRaw] = useState(""),
    [measure, setMeasure] = useState<Measurement | null>(null),
    [error, setError] = useState(""),
    [recording, setRecording] = useState<Blob | null>(null),
    [seconds, setSeconds] = useState(0),
    [show, setShow] = useState(
      mode === "Blind Mode" ? false : settings.showDecoded,
    ),
    [lives, setLives] = useState(3),
    [typed, setTyped] = useState(""),
    [receiving, setReceiving] = useState(false),
    [subtitle, setSubtitle] = useState("");
  const mic = useRef<MicrophoneDecoder | null>(null),
    keyboard = useRef<TimingDecoder | null>(null),
    start = useRef(0),
    held = useRef(false),
    timer = useRef<number | undefined>(undefined),
    recordingId = useRef<string | undefined>(undefined),
    decodedRef = useRef(""),
    timelineRef = useRef<
      { at: number; kind: string; value: string; duration?: number }[]
    >([]),
    recRef = useRef<Blob | null>(null),
    statusRef = useRef<"idle" | "listening" | "finished">("idle"),
    finishRef = useRef<() => void>(() => {}),
    dotHeld = useRef(false),
    dashHeld = useRef(false),
    keyerRunning = useRef(false),
    keyerTone = useRef(false),
    lastSymbol = useRef<"dot" | "dash">("dash");
  useEffect(() => {
    setStatus("idle");
    statusRef.current = "idle";
    setLives(3);
    setDecoded("");
    decodedRef.current = "";
    setRaw("");
    timelineRef.current = [];
    setMeasure(null);
    setRecording(null);
    recRef.current = null;
    setSeconds(0);
    setError("");
    setTyped("");
    recordingId.current = undefined;
    return () => {
      void mic.current?.stop();
      mic.current = null;
      if (timer.current) clearInterval(timer.current);
    };
  }, [target, mode]);
  useEffect(() => {
    if (status !== "listening") return;
    timer.current = window.setInterval(() => {
      const s = Math.floor((performance.now() - start.current) / 1000);
      setSeconds(s);
      const limit = mode === "Time Attack" ? timeLimit : 0;
      if (limit && s >= limit) finish();
    }, 250);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [status, mode]);
  const prompt = mode === "Free Transmission" ? null : target;
  const event = (e: DecodeEvent) => {
    for (const item of practiceEvents(prompt, decodedRef.current.length, e))
      appendEvent(item);
  };
  const appendEvent = (e: DecodeEvent) => {
    timelineRef.current.push({
      at: e.at,
      kind: e.kind,
      value: e.value,
      duration: e.duration,
    });
    if (e.kind === "symbol") setRaw((r) => r + e.value);
    if (e.kind === "character" || e.kind === "space") {
      decodedRef.current += e.value;
      setDecoded(decodedRef.current);
      if (e.kind === "character") {
        setRaw("");
        const pos = decodedRef.current.length - 1;
        const mistake = !!target[pos] && target[pos] !== e.value;
        if (mode === "Perfect Run" && mistake)
          setTimeout(() => finishRef.current(), 0);
        if (mode === "Survival" && mistake)
          setLives((l) => {
            if (l <= 1) setTimeout(() => finishRef.current(), 0);
            return Math.max(0, l - 1);
          });
        if (mode === "Random Letters") setTimeout(() => finishRef.current(), 0);
      }
    }
  };
  const startListening = async (source = input) => {
    timelineRef.current = [];
    setCue("letter");
    setError("");
    setDecoded("");
    decodedRef.current = "";
    setRaw("");
    setRecording(null);
    recRef.current = null;
    setSeconds(0);
    start.current = performance.now();
    if (source === "microphone") {
      try {
        setStarting(true);
        const instance = new MicrophoneDecoder(settings);
        instance.onError = (message) => {
          statusRef.current = "idle";
          setStatus("idle");
          setError(message);
          mic.current = null;
        };
        instance.decoder.onCue = setCue;
        instance.onEvent = event;
        instance.onMeasure = (m) => setMeasure(m);
        instance.onRecording = async (b) => {
          setRecording(b);
          recRef.current = b;
          if (settings.storeRecordings && recordingId.current)
            await saveRecording(recordingId.current, b);
        };
        if (settings.storeRecordings) recordingId.current = crypto.randomUUID();
        mic.current = instance;
        await instance.start();
        if (mic.current !== instance) return;
        start.current = performance.now();
        if (!instance.recorder) {
          recordingId.current = undefined;
          setError(
            "Listening without recording. This browser could not start the recorder.",
          );
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return;
      } finally {
        setStarting(false);
      }
    } else {
      const d = new TimingDecoder(
        settings.wpm,
        settings.tolerance,
        settings.farnsworth,
        settings.autoWpm,
        settings.charSpacing,
        settings.wordSpacing,
      );
      d.onCue = setCue;
      d.onEvent = event;
      keyboard.current = d;
    }
    setStatus("listening");
    statusRef.current = "listening";
  };
  const finish = async () => {
    if (statusRef.current !== "listening") return;
    statusRef.current = "finished";
    const elapsed = Math.max(1, (performance.now() - start.current) / 1000);
    if (mic.current) {
      await mic.current.stop();
      mic.current = null;
    } else keyboard.current?.flush(elapsed * 1000);
    const actual = decodedRef.current.trim();
    if (!actual && input === "microphone") {
      setStatus("idle");
      setError("No Morse signal decoded. Check the microphone and try again.");
      return;
    }
    const scoredTarget =
      mode === "Time Attack"
        ? target.slice(0, Math.min(target.length, actual.length))
        : target;
    const alignment = alignText(scoredTarget, actual);
    const gaps = timelineRef.current.filter((e) => e.kind === "gap");
    const wordGaps = gaps
      .filter((e) => e.value === "word")
      .map((e) => e.duration || 0);
    const wordGapDeviation = wordGaps.length
      ? wordGaps.reduce(
          (a, x) =>
            a +
            Math.abs(x - (7 * 1200) / settings.wpm) /
              ((7 * 1200) / settings.wpm),
          0,
        ) / wordGaps.length
      : 0;
    const symbolEvents = timelineRef.current.filter(
      (e) => e.kind === "symbol" && e.duration,
    );
    const dotDurations = symbolEvents
      .filter((e) => e.value === ".")
      .map((e) => e.duration!);
    const dashDurations = symbolEvents
      .filter((e) => e.value === "-")
      .map((e) => e.duration!);
    const avg = (a: number[]) =>
      a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const expected = 1200 / settings.wpm;
    const consistency = symbolEvents.length
      ? Math.round(
          Math.max(
            0,
            100 -
              100 *
                avg([
                  ...dotDurations.map((x) => Math.abs(x - expected) / expected),
                  ...dashDurations.map(
                    (x) => Math.abs(x - 3 * expected) / (3 * expected),
                  ),
                ]),
          ),
        )
      : 0;
    const s: Session = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      mode: campaignId ? "Adventure" : mode,
      target: scoredTarget,
      actual,
      accuracy: alignment.accuracy,
      spacing: Math.max(
        0,
        Math.round(
          100 -
            Math.abs(
              wordGaps.length - (scoredTarget.trim().match(/ /g) || []).length,
            ) *
              20 -
            wordGapDeviation * 100,
        ),
      ),
      wpm: Math.min(
        60,
        Math.round(
          (mode === "Free Transmission" ? actual.length : alignment.correct) /
            5 /
            (elapsed / 60),
        ),
      ),
      duration: elapsed,
      xp: 0,
      gold: 0,
      stars: 0,
      recordingId: recordingId.current,
      timeline: [...timelineRef.current],
      timingConsistency: consistency,
      dotMs: Math.round(avg(dotDurations)),
      dashMs: Math.round(avg(dashDurations)),
    };
    setStatus("finished");
    onFinish(s);
    if (
      settings.autoAdvance ||
      mode === "Endless Mode" ||
      mode === "Random Letters"
    )
      setTimeout(onNext, 1600);
    if (settings.sound)
      playSound(alignment.accuracy >= 80 ? "xp" : "wrong", settings.volume);
  };
  const restart = async () => {
    if (mic.current) {
      await mic.current.stop();
      mic.current = null;
    }
    keyboard.current?.reset();
    setStatus("idle");
    statusRef.current = "idle";
    setLives(3);
    setDecoded("");
    decodedRef.current = "";
    setRaw("");
    setMeasure(null);
    timelineRef.current = [];
    setError("");
  };
  useEffect(() => {
    if (status !== "listening" || input === "microphone") return;
    const ticker = setInterval(
      () =>
        keyboard.current?.feed(
          held.current || keyerTone.current,
          performance.now() - start.current,
        ),
      12,
    );
    return () => clearInterval(ticker);
  }, [status, input]);
  const keyerLoop = async () => {
    if (keyerRunning.current) return;
    keyerRunning.current = true;
    while (
      (dotHeld.current || dashHeld.current) &&
      statusRef.current === "listening"
    ) {
      const symbol =
        dotHeld.current && dashHeld.current
          ? lastSymbol.current === "dot"
            ? "dash"
            : "dot"
          : dotHeld.current
            ? "dot"
            : "dash";
      lastSymbol.current = symbol;
      const duration = (1200 / settings.wpm) * (symbol === "dot" ? 1 : 3);
      const at = performance.now() - start.current;
      keyerTone.current = true;
      keyboard.current?.feed(true, at);
      await new Promise((r) => setTimeout(r, duration));
      keyerTone.current = false;
      keyboard.current?.feed(false, performance.now() - start.current);
      await new Promise((r) => setTimeout(r, 1200 / settings.wpm));
    }
    keyerRunning.current = false;
  };
  useEffect(() => {
    if (status !== "listening" || input !== "keyboard") return;
    const down = (e: KeyboardEvent) => {
      if (!["Space", settings.keyDot, settings.keyDash].includes(e.code))
        return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Space") {
        if (held.current) return;
        held.current = true;
        keyboard.current?.feed(true, performance.now() - start.current);
      } else {
        if (e.code === settings.keyDot) dotHeld.current = true;
        else dashHeld.current = true;
        void keyerLoop();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        held.current = false;
        keyboard.current?.feed(false, performance.now() - start.current);
      }
      if (e.code === settings.keyDot) dotHeld.current = false;
      if (e.code === settings.keyDash) dashHeld.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      dotHeld.current = false;
      dashHeld.current = false;
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [status, input, settings]);
  const replay = async () => {
    const b =
      recRef.current ||
      recording ||
      (lastSession?.recordingId
        ? await getRecording(lastSession.recordingId)
        : undefined);
    if (b) {
      const url = URL.createObjectURL(b);
      const a = new Audio(url);
      a.ontimeupdate = () => {
        const events = (lastSession?.timeline || timelineRef.current).filter(
          (e) =>
            (e.kind === "character" || e.kind === "space") &&
            e.at <= a.currentTime * 1000,
        );
        setSubtitle(events.map((e) => e.value).join(""));
      };
      a.onended = () => URL.revokeObjectURL(url);
      await a.play();
    } else setError("No recording is available for this session.");
  };
  const download = async () => {
    const b =
      recRef.current ||
      recording ||
      (lastSession?.recordingId
        ? await getRecording(lastSession.recordingId)
        : undefined);
    if (!b) return;
    const url = URL.createObjectURL(b),
      a = document.createElement("a");
    a.href = url;
    a.download = `morse-odyssey-${Date.now()}.${b.type.includes("mp4") ? "mp4" : "webm"}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  finishRef.current = () => {
    void finish();
  };
  const live = status === "listening";
  const recentMarks = timelineRef.current
    .slice(-32)
    .filter((e) => e.kind === "symbol")
    .slice(-8);
  const al = alignText(target, live ? decoded.trimEnd() : decoded, live),
    aligned = al.items.filter((x) => x.expected);
  const boundary = target[aligned.length] === " ";
  const nextIndex = boundary ? aligned.length + 1 : aligned.length;
  const displayCue = prompt === null ? cue : practiceCue(cue, decoded);
  const ready =
    live && (displayCue === "word" || (!boundary && displayCue === "letter"));
  const wordReady = ready && boundary;
  useEffect(() => {
    targetRef.current
      ?.querySelector(".current")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [ready, nextIndex]);
  const progress = al.items.filter((x) => x.kind === "correct").length,
    wordCount = target.trim().split(/\s+/).length,
    wordsDone = decoded
      .trim()
      .split(/\s+/)
      .filter((w, i) => w === target.trim().split(/\s+/)[i]).length;
  let liveCombo = initialCombo;
  for (const item of al.items) {
    if (item.kind === "correct" && item.expected !== " ") liveCombo++;
    else if (item.kind !== "missing" && item.kind !== "correct") liveCombo = 0;
  }
  const quality = measure
    ? measure.active
      ? measure.strength / Math.max(measure.noise, 0.0001)
      : 0
    : 0;
  if (mode === "Receiving Practice")
    return (
      <section className="training card">
        <div className="eyebrow">RECEIVE & DECODE</div>
        <h2>Listen to the transmission</h2>
        <p className="muted">
          Type the message you hear. You can replay it as often as you need.
        </p>
        <div className="receiver-art">⌁ · ━ · ⌁</div>
        <button
          className="btn primary"
          disabled={receiving}
          onClick={async () => {
            setReceiving(true);
            await playMorse(target, settings.wpm, settings.receiveVolume);
            setReceiving(false);
          }}
        >
          <Volume2 size={18} />{" "}
          {receiving ? "Transmitting…" : "Play Morse audio"}
        </button>
        <input
          className="text-input large-input"
          value={typed}
          onChange={(e) => setTyped(e.target.value.toUpperCase())}
          placeholder="Type what you heard"
        />
        <button
          className="btn"
          onClick={() => {
            const s: Session = {
              id: crypto.randomUUID(),
              date: new Date().toISOString(),
              mode,
              target,
              actual: typed,
              accuracy: alignText(target, typed).accuracy,
              spacing: 100,
              wpm: settings.wpm,
              duration: 1,
              xp: 0,
              gold: 0,
              stars: 0,
            };
            onFinish(s);
            setStatus("finished");
          }}
        >
          Check answer
        </button>
        {status === "finished" && (
          <div className="result-inline">
            Target: {target} · Your answer: {typed}{" "}
            <button className="btn small" onClick={onNext}>
              Next
            </button>
          </div>
        )}
      </section>
    );
  return (
    <section className="training">
      <div className="training-head">
        <div>
          <div className="eyebrow">
            {campaignId
              ? `ADVENTURE · LEVEL ${campaignId}`
              : mode.toUpperCase()}
          </div>
          <h2>
            {mode === "Free Transmission"
              ? "Open channel"
              : "Transmit the following"}
          </h2>
        </div>
        <div className={`live-badge ${status === "listening" ? "active" : ""}`}>
          <span />{" "}
          {status === "listening"
            ? mic.current?.recorder?.state === "recording"
              ? "RECORDING"
              : "LISTENING"
            : "STANDBY"}
        </div>
      </div>
      {bossPhase && (
        <div className="boss-status">
          <span>♛ BOSS TRANSMISSION · PHASE {bossPhase} / 3</span>
          <div className="progress">
            <div style={{ width: `${(4 - bossPhase) * 33.33}%` }} />
          </div>
        </div>
      )}
      {mode !== "Free Transmission" && (
        <div
          className="target-display"
          ref={targetRef}
          aria-label={`Target: ${target}`}
        >
          {Array.from(target.matchAll(/\S+/g), (match) => {
            const start = match.index!;
            return (
              <div
                key={start}
                className={
                  "target-word" +
                  (wordReady && start === nextIndex ? " word-ready" : "")
                }
              >
                {match[0].split("").map((c, j) => {
                  const i = start + j;
                  return (
                    <span
                      key={j}
                      className={
                        ready && i === nextIndex
                          ? "current"
                          : aligned[i]?.kind || ""
                      }
                    >
                      {c}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
      <div className="decode-panel card">
        <div className="panel-top">
          <span>
            <Signal size={16} /> LIVE SIGNAL
          </span>
          <span>
            {settings.wpm} WPM · {seconds}s
          </span>
        </div>
        <div className="waveform" aria-label="Live microphone waveform">
          <svg viewBox="0 0 320 70" preserveAspectRatio="none">
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              points={(measure?.waveform || Array(32).fill(0))
                .map((v, i) => `${(i * 320) / 31},${35 - v * 280}`)
                .join(" ")}
            />
          </svg>
        </div>
        <div className="signal-row">
          <div>
            <span className="eyebrow">RAW MORSE</span>
            <div className="morse-output">
              {raw ? raw.replaceAll(".", "·").replaceAll("-", "━") : "Waiting…"}
            </div>
          </div>
          <div>
            <span className="eyebrow">DECODED</span>
            {prompt !== null && live && decoded.endsWith(" ") && show && (
              <span className="word-next">Next word</span>
            )}
            <div className="decoded-output">
              {!show ? (
                "••••••"
              ) : !decoded ? (
                "Waiting for signal…"
              ) : (
                <>
                  {live && displayCue === "letter"
                    ? decoded.trimEnd()
                    : decoded}
                  {live && (
                    <span
                      aria-hidden="true"
                      className={`decode-caret ${displayCue} ${prompt !== null && !decoded.endsWith(" ") ? "inside-word" : ""}`}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        <div className="meter">
          <div style={{ width: `${Math.min(100, quality * 25)}%` }} />
        </div>
        <div className="signal-caption">
          {measure
            ? `${measure.lockedHz ? "Locked " + Math.round(measure.lockedHz) + " Hz" : settings.autoFrequency ? "Finding trainer pitch" : "Tuned to " + settings.frequency + " Hz"} · Signal ${measure.active ? Math.round(measure.strength * 1000) : 0} · Noise ${Math.round(measure.noise * 1000)} · ${measure.active ? "Tone detected" : "Waiting for tone"}`
            : "Microphone signal appears here"}
        </div>
      </div>
      {mode === "Survival" && (
        <div className="lives">
          {"♥".repeat(lives)}
          {"♡".repeat(3 - lives)} lives remaining
        </div>
      )}
      {mode === "Time Attack" && (
        <div className="lives">
          {Math.max(0, timeLimit - seconds)} seconds remaining
        </div>
      )}
      <div className="training-stats">
        <div>
          <b>{mode === "Free Transmission" ? "—" : `${al.accuracy}%`}</b>
          <span>Accuracy</span>
        </div>
        <div>
          <b>{progress}</b>
          <span>Correct</span>
        </div>
        <div>
          <b>
            {mode === "Free Transmission"
              ? decoded.length
              : `${wordsDone}/${wordCount}`}
          </b>
          <span>{mode === "Free Transmission" ? "Characters" : "Words"}</span>
        </div>
        <div>
          <b>
            {Math.max(
              1,
              Math.round(decoded.length / 5 / (Math.max(seconds, 1) / 60)),
            )}
          </b>
          <span>Effective WPM</span>
        </div>
      </div>
      <div className="live-rewards">
        <span>ϟ {liveCombo} COMBO</span>
        <span>+{progress * 2} XP EARNING</span>
        {settings.hints && target[nextIndex] && (
          <span>
            HINT {target[nextIndex]} = {MORSE[target[nextIndex]] || "SPACE"}
          </span>
        )}
      </div>
      {error && (
        <div className="alert">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}
      {status === "listening" &&
        input === "microphone" &&
        !decoded &&
        !raw &&
        quality < 1.4 &&
        seconds > 2 && (
          <div className="alert subtle">
            <AlertTriangle size={17} />
            No steady tone yet. Move the trainer closer and enable Auto detect
            frequency in Settings. On iPad, choose Standard mic mode in Control
            Center if available.
          </div>
        )}
      <div className="controls">
        <select
          className="select"
          value={input}
          onChange={(e) => setInput(e.target.value as typeof input)}
          disabled={starting || status === "listening"}
        >
          <option value="microphone">Microphone paddle</option>
          <option value="keyboard">Keyboard key</option>
          <option value="touch">Touch paddle</option>
        </select>
        {status === "idle" ? (
          <button
            className="btn primary"
            disabled={starting}
            onClick={() => startListening()}
          >
            <Mic size={17} />{" "}
            {starting ? "Starting microphone…" : "Start listening"}
          </button>
        ) : status === "listening" ? (
          <button className="btn primary" onClick={finish}>
            <Square size={16} /> Finish transmission
          </button>
        ) : (
          <button className="btn primary" onClick={onNext}>
            <SkipForward size={17} /> Next challenge
          </button>
        )}
        <button className="btn ghost" onClick={restart}>
          <RotateCcw size={17} /> Restart
        </button>
        <button className="btn ghost" onClick={onSkip}>
          <SkipForward size={17} /> Skip
        </button>
        <button className="btn ghost" onClick={() => setShow((x) => !x)}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}{" "}
          {show ? "Hide" : "Show"} decoded
        </button>
        <button className="btn ghost" onClick={onSettings}>
          Adjust decoder
        </button>
      </div>
      {status === "listening" && input === "touch" && (
        <div className="touch-paddles">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              dotHeld.current = true;
              void keyerLoop();
            }}
            onPointerUp={() => (dotHeld.current = false)}
            onPointerCancel={() => (dotHeld.current = false)}
            aria-label="Dot paddle"
          >
            ·<small>DOT</small>
          </button>
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              dashHeld.current = true;
              void keyerLoop();
            }}
            onPointerUp={() => (dashHeld.current = false)}
            onPointerCancel={() => (dashHeld.current = false)}
            aria-label="Dash paddle"
          >
            ━<small>DASH</small>
          </button>
        </div>
      )}
      {mode === "Free Transmission" && (
        <div className="controls free-tools">
          <button
            className="btn"
            onClick={() => navigator.clipboard.writeText(decoded)}
          >
            Copy text
          </button>
          <button
            className="btn"
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([decoded], { type: "text/plain" }),
              );
              a.download = "morse-transmission.txt";
              a.click();
            }}
          >
            Export text
          </button>
        </div>
      )}
      {input === "keyboard" && (
        <p className="hint">
          Hold Space as a straight key, or tap{" "}
          {settings.keyDot.replace("Key", "")} for dot and{" "}
          {settings.keyDash.replace("Key", "")} for dash.
        </p>
      )}
      <details className="diagnostics">
        <summary>Decoder diagnostics</summary>
        <div className="diagnostic-grid">
          <span>
            Frequency{" "}
            <b>
              {measure
                ? Math.round(measure.lockedHz ?? measure.frequency)
                : "—"}{" "}
              Hz
            </b>
          </span>
          <span>
            Signal <b>{measure?.strength.toFixed(3) || "—"}</b>
          </span>
          <span>
            Noise <b>{measure?.noise.toFixed(3) || "—"}</b>
          </span>
          <span>
            Dot estimate{" "}
            <b>
              {mic.current?.decoder.dotMs ||
                keyboard.current?.dotMs ||
                Math.round(1200 / settings.wpm)}{" "}
              ms
            </b>
          </span>
          <span>
            WPM <b>{mic.current?.decoder.wpm || settings.wpm}</b>
          </span>
          <span>
            Raw <b>{raw || "—"}</b>
          </span>
          <span style={{ gridColumn: "1 / -1" }}>
            Last marks (ms){" "}
            <b>
              {recentMarks
                .map(
                  (e) =>
                    (e.value === "." ? "dit " : "dah ") +
                    Math.round(e.duration ?? 0),
                )
                .join(" · ") || "—"}
            </b>
          </span>
          <span>
            Last gap{" "}
            <b>
              {Math.round(
                [...timelineRef.current].reverse().find((e) => e.kind === "gap")
                  ?.duration || 0,
              )}{" "}
              ms
            </b>
          </span>
        </div>
      </details>
      {status === "finished" && lastSession && (
        <div className="results card">
          <div className="eyebrow">TRANSMISSION COMPLETE</div>
          <h2>
            {mode === "Free Transmission"
              ? "Transmission saved"
              : lastSession.accuracy >= 98
                ? "Outstanding signal!"
                : lastSession.accuracy >= 80
                  ? "Transmission received"
                  : "Keep tuning your signal"}
          </h2>
          {lastSession.target && (
            <p className="result-target">TARGET · {lastSession.target}</p>
          )}
          <div className="results-score">
            {mode === "Free Transmission"
              ? lastSession.actual.length
              : lastSession.accuracy}
            <small>
              {mode === "Free Transmission"
                ? "characters decoded"
                : "% accuracy"}
            </small>
          </div>
          {mode !== "Free Transmission" && (
            <div className="stars">
              {"★".repeat(lastSession.stars)}
              {"☆".repeat(3 - lastSession.stars)}
            </div>
          )}
          <div className="result-grid">
            <div>
              Actual{" "}
              <strong>{lastSession.actual || "No signal decoded"}</strong>
            </div>
            <div>
              Character speed <strong>{settings.wpm} WPM</strong>
            </div>
            <div>
              Effective speed <strong>{lastSession.wpm} WPM</strong>
            </div>
            <div>
              Word spacing <strong>{lastSession.spacing}%</strong>
            </div>
            <div>
              Timing consistency{" "}
              <strong>{lastSession.timingConsistency || 0}%</strong>
            </div>
            <div>
              Dot / dash{" "}
              <strong>
                {lastSession.dotMs || 0} / {lastSession.dashMs || 0} ms
              </strong>
            </div>
            <div>
              XP earned <strong className="gold">+{lastSession.xp} XP</strong>
            </div>
            <div>
              Gold earned <strong className="gold">+{lastSession.gold}</strong>
            </div>
            <div>
              Correct characters{" "}
              <strong>
                {
                  alignText(
                    lastSession.target,
                    lastSession.actual,
                  ).items.filter(
                    (x) => x.kind === "correct" && x.expected !== " ",
                  ).length
                }
              </strong>
            </div>
            <div>
              Incorrect characters{" "}
              <strong>
                {alignText(lastSession.target, lastSession.actual).incorrect}
              </strong>
            </div>
            <div>
              Missing characters{" "}
              <strong>
                {alignText(lastSession.target, lastSession.actual).missing}
              </strong>
            </div>
            <div>
              Extra characters{" "}
              <strong>
                {alignText(lastSession.target, lastSession.actual).extra}
              </strong>
            </div>
            <div>
              Longest combo{" "}
              <strong>
                {lastSession.longestCombo || 0} · best {bestCombo}
              </strong>
            </div>
            <div>
              Quest progress <strong>{questsReady} ready to claim</strong>
            </div>
            <div>
              Speed record <strong>{bestWpm} WPM</strong>
            </div>
          </div>
          <div className="mistakes">
            {alignText(lastSession.target, lastSession.actual)
              .items.filter((x) => x.kind !== "correct" && x.expected !== " ")
              .slice(0, 12)
              .map((x, i) => (
                <span key={i}>
                  {x.kind}: {x.actual || "∅"} → {x.expected || "∅"}{" "}
                  {MORSE[x.expected] && <code>{MORSE[x.expected]}</code>}
                </span>
              ))}
          </div>
          {subtitle && <div className="replay-subtitle">{subtitle}</div>}
          <div className="controls">
            <button className="btn" onClick={replay}>
              <Play size={16} /> Replay recording
            </button>
            <button className="btn" onClick={download}>
              <Download size={16} /> Download
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
