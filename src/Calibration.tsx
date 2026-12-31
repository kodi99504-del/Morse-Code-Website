import { useEffect, useRef, useState } from "react";
import { MicrophoneDecoder } from "./audio/microphone";
import type { Settings } from "./lib/settings";
import type { Measurement, DecodeEvent } from "./lib/morse";
import {
  CheckCircle2,
  AlertTriangle,
  Mic,
  Radio,
  RotateCcw,
} from "lucide-react";
export default function Calibration({
  settings,
  onSave,
}: {
  settings: Settings;
  onSave: (v: Partial<Settings>) => void;
}) {
  const [step, setStep] = useState(0),
    [error, setError] = useState(""),
    [ambient, setAmbient] = useState<number[]>([]),
    [dots, setDots] = useState<number[]>([]),
    [dashes, setDashes] = useState<number[]>([]),
    [frequencies, setFrequencies] = useState<number[]>([]),
    [test, setTest] = useState(""),
    [live, setLive] = useState<Measurement | null>(null);
  const mic = useRef<MicrophoneDecoder | null>(null),
    stepRef = useRef(step);
  stepRef.current = step;
  useEffect(
    () => () => {
      void mic.current?.stop();
    },
    [],
  );
  const handleMeasure = (m: Measurement) => {
    setLive(m);
    if (stepRef.current === 1 && !m.active)
      setAmbient((a) => (a.length < 200 ? [...a, m.strength] : a));
    if ((stepRef.current === 2 || stepRef.current === 3) && m.active)
      setFrequencies((a) => (a.length < 100 ? [...a, m.frequency] : a));
  };
  const handleEvent = (e: DecodeEvent) => {
    if (e.kind === "symbol" && e.duration) {
      if (stepRef.current === 2) setDots((a) => [...a, e.duration!]);
      if (stepRef.current === 3) setDashes((a) => [...a, e.duration!]);
    }
    if (stepRef.current === 4 && e.kind === "character")
      setTest((t) => t + e.value);
  };
  const start = async () => {
    if (mic.current) return;
    setAmbient([]);
    setDots([]);
    setDashes([]);
    setFrequencies([]);
    setTest("");
    setError("");
    try {
      const d = new MicrophoneDecoder({
        ...settings,
        sensitivity: Math.min(settings.sensitivity, 1.5),
        autoFrequency: true,
        noiseThreshold: 0.001,
      });
      d.onMeasure = handleMeasure;
      d.onEvent = handleEvent;
      mic.current = d;
      d.onError = (message) => {
        setError(message);
        setStep(0);
        mic.current = null;
      };
      await d.start(false);
      setStep(1);
    } catch (e) {
      mic.current = null;
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const average = (a: number[]) =>
    a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const median = (a: number[]) =>
    a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0;
  const dot = median(dots),
    dash = median(dashes),
    frequency = Math.round(median(frequencies) || settings.frequency),
    noise = average(ambient),
    wpm = dot
      ? Math.max(5, Math.min(60, Math.round(1200 / dot)))
      : settings.wpm;
  const finish = async () => {
    await mic.current?.stop();
    mic.current = null;
    setStep(5);
  };
  const save = () => {
    onSave({
      frequency,
      autoFrequency: false,
      wpm,
      noiseThreshold: Math.max(0.001, Math.min(0.05, noise * 2)),
    });
    setStep(0);
  };
  return (
    <div className="calibration">
      <div className="calibration-step">
        <Mic size={18} /> Calibration wizard ·{" "}
        {step === 0 ? "ready" : step === 5 ? "results" : `step ${step} of 4`}
      </div>
      {step === 0 ? (
        <>
          <p>
            Connect your trainer and paddle, then allow microphone access. Use
            the microphone near your trainer speaker.
          </p>
          <button className="btn secondary" onClick={start}>
            Allow microphone & begin
          </button>
        </>
      ) : step === 1 ? (
        <>
          <p>Stay quiet for a few seconds while we sample the room noise.</p>
          <div className="calibration-value">
            {ambient.length} samples · noise {noise.toFixed(4)}
          </div>
          <button
            className="btn primary"
            disabled={ambient.length < 15}
            onClick={() => setStep(2)}
          >
            Next: send dots
          </button>
        </>
      ) : step === 2 ? (
        <>
          <p>Transmit several short dots with your physical paddle.</p>
          <div className="calibration-value">
            {dots.length} dots · {Math.round(dot)} ms
          </div>
          <button
            className="btn primary"
            disabled={dots.length < 3}
            onClick={() => setStep(3)}
          >
            Next: send dashes
          </button>
        </>
      ) : step === 3 ? (
        <>
          <p>Transmit several long dashes.</p>
          <div className="calibration-value">
            {dashes.length} dashes · {Math.round(dash)} ms
          </div>
          <button
            className="btn primary"
            disabled={dashes.length < 3}
            onClick={() => {
              mic.current?.decoder.reset();
              mic.current?.update({
                ...settings,
                wpm,
                frequency,
                autoFrequency: false,
                noiseThreshold: Math.max(0.001, noise * 2),
              });
              setStep(4);
            }}
          >
            Next: send TEST
          </button>
        </>
      ) : step === 4 ? (
        <>
          <p>
            Transmit TEST at your normal speed. Check the decoded characters
            below.
          </p>
          <div className="calibration-value">{test || "Waiting for TEST…"}</div>
          <button className="btn primary" onClick={finish}>
            Show results
          </button>
        </>
      ) : (
        <>
          <div className="calibration-results">
            <div>
              <Radio size={17} /> Detected tone <strong>{frequency} Hz</strong>
            </div>
            <div>
              Dot duration <strong>{Math.round(dot)} ms</strong>
            </div>
            <div>
              Dash duration <strong>{Math.round(dash)} ms</strong>
            </div>
            <div>
              Estimated speed <strong>{wpm} WPM</strong>
            </div>
            <div>
              Room noise <strong>{noise.toFixed(4)}</strong>
            </div>
            <div>
              TEST check{" "}
              <strong className={test.includes("TEST") ? "good" : "warning"}>
                {test.includes("TEST")
                  ? "Passed"
                  : test || "No characters decoded"}
              </strong>
            </div>
          </div>
          {!test.includes("TEST") && (
            <p className="calibration-warning">
              <AlertTriangle size={16} /> Signal quality needs attention. Move
              the microphone closer and try again if results look wrong.
            </p>
          )}
          <div className="controls">
            <button className="btn primary" onClick={save}>
              <CheckCircle2 size={16} /> Save calibration
            </button>
            <button className="btn" onClick={() => setStep(0)}>
              <RotateCcw size={16} /> Try again
            </button>
          </div>
        </>
      )}
      {live && step > 0 && step < 5 && (
        <div className="calibration-live">
          Live signal: {Math.round(live.frequency)} Hz ·{" "}
          {live.active ? "TONE" : "quiet"} · strength {live.strength.toFixed(3)}
        </div>
      )}
      {error && (
        <p className="calibration-warning">
          <AlertTriangle size={16} />
          {error}
        </p>
      )}
    </div>
  );
}
