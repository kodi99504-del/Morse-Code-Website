import { ToneGate } from "./toneGate";
import {
  TimingDecoder,
  type Measurement,
  type DecodeEvent,
} from "../lib/morse";
export type AudioSettings = {
  deviceId: string;
  frequency: number;
  autoFrequency: boolean;
  sensitivity: number;
  noiseThreshold: number;
  wpm: number;
  autoWpm: boolean;
  tolerance: number;
  farnsworth: number;
  charSpacing: number;
  wordSpacing: number;
};
export class MicrophoneDecoder {
  context?: AudioContext;
  stream?: MediaStream;
  source?: MediaStreamAudioSourceNode;
  worklet?: AudioWorkletNode;
  silentOutput?: GainNode;
  recorder?: MediaRecorder;
  chunks: Blob[] = [];
  decoder: TimingDecoder;
  settings: AudioSettings;
  onEvent: (e: DecodeEvent) => void = () => {};
  onMeasure: (m: Measurement) => void = () => {};
  onRecording: (b: Blob) => void = () => {};
  onError: (s: string) => void = () => {};
  private gate = new ToneGate();
  private sampleTime = 0;
  private stopped = false;
  private watchdog?: number;
  private checkInput = () => {
    if (this.stopped) return;
    this.onError(
      "Microphone audio stopped. Return to Safari, check microphone access and tap Start again.",
    );
    void this.stop();
  };
  constructor(settings: AudioSettings) {
    this.settings = settings;
    this.decoder = new TimingDecoder(
      settings.wpm,
      settings.tolerance,
      settings.farnsworth,
      settings.autoWpm,
      settings.charSpacing,
      settings.wordSpacing,
    );
    this.decoder.onEvent = (e) => this.onEvent(e);
  }
  async start(record = true) {
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error("Microphone access requires HTTPS or localhost.");
    try {
      // Safari needs resume() in the original tap handler, before permission UI.
      const context = (this.context = new AudioContext());
      const activation = context.resume().catch(() => undefined);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: this.settings.deviceId
            ? { ideal: this.settings.deviceId }
            : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });
      if (this.stopped) {
        stream.getTracks().forEach((track) => track.stop());
        throw Error("Microphone start cancelled.");
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = this.checkInput;
      let timeout: number | undefined;
      await Promise.race([
        activation,
        new Promise((resolve) => {
          timeout = window.setTimeout(resolve, 3000);
        }),
      ]);
      clearTimeout(timeout);
      if (context.state !== "running")
        throw Error(
          "Safari paused audio. Tap Start again with this page open in Safari.",
        );
      if (!context.audioWorklet)
        throw Error(
          "AudioWorklet is unavailable. Open this site directly in an updated Safari.",
        );
      await this.context.audioWorklet.addModule(
        import.meta.env.BASE_URL + "tone-worklet.js",
      );
      this.source = this.context.createMediaStreamSource(this.stream);
      this.worklet = new AudioWorkletNode(this.context, "morse-tone");
      this.worklet.port.postMessage({
        frequency: this.settings.frequency,
        auto: this.settings.autoFrequency,
        sensitivity: this.settings.sensitivity,
        threshold: this.settings.noiseThreshold,
      });
      this.source.connect(this.worklet);
      this.silentOutput = this.context.createGain();
      this.silentOutput.gain.value = 0;
      this.worklet.connect(this.silentOutput).connect(this.context.destination);
      this.worklet.port.onmessage = (e) => this.measure(e.data);
      this.decoder.reset();
      this.watchdog = window.setTimeout(this.checkInput, 5000);
      this.chunks = [];
      if (record && typeof MediaRecorder !== "undefined")
        try {
          const type = MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : MediaRecorder.isTypeSupported("audio/mp4")
              ? "audio/mp4"
              : "";
          this.recorder = new MediaRecorder(
            this.stream,
            type ? { mimeType: type } : undefined,
          );
          this.recorder.ondataavailable = (e) => {
            if (e.data.size) this.chunks.push(e.data);
          };
          this.recorder.onstop = () => {
            if (this.chunks.length)
              this.onRecording(
                new Blob(this.chunks, {
                  type: this.recorder?.mimeType || "audio/webm",
                }),
              );
          };
          this.recorder.start();
        } catch {
          // Recording is optional. Keep the microphone graph running.
          this.recorder = undefined;
        }
    } catch (e) {
      await this.stop();
      if (e instanceof DOMException && e.name === "NotAllowedError")
        throw Error(
          "Microphone blocked. In Safari open the page menu → Website Settings → Microphone → Allow, then retry.",
        );
      throw e;
    }
  }
  private measure(data: Measurement) {
    if (this.stopped) return;
    this.sampleTime = data.at * 1000;
    clearTimeout(this.watchdog);
    this.watchdog = window.setTimeout(this.checkInput, 5000);
    const active = this.gate.feed(data, this.decoder);
    const accepted =
      active &&
      data.active &&
      Math.abs(data.frequency - this.gate.lockedHz) <= 12;
    this.onMeasure({
      ...data,
      active: accepted,
      lockedHz: this.gate.lockedHz || undefined,
      waveform: accepted ? data.waveform : undefined,
    });
  }
  update(settings: AudioSettings) {
    if (
      settings.frequency !== this.settings.frequency ||
      settings.autoFrequency !== this.settings.autoFrequency
    )
      this.gate = new ToneGate();
    this.settings = settings;
    this.decoder.wpm = settings.wpm;
    this.decoder.autoWpm = settings.autoWpm;
    this.decoder.tolerance = settings.tolerance;
    this.decoder.farnsworth = settings.farnsworth;
    this.decoder.charSpacing = settings.charSpacing;
    this.decoder.wordSpacing = settings.wordSpacing;
    this.worklet?.port.postMessage({
      frequency: settings.frequency,
      auto: settings.autoFrequency,
      sensitivity: settings.sensitivity,
      threshold: settings.noiseThreshold,
    });
  }
  async stop() {
    if (this.stopped) return;
    this.stopped = true;
    clearTimeout(this.watchdog);
    this.decoder.flush(this.sampleTime);
    if (this.recorder?.state === "recording") this.recorder.stop();
    this.worklet?.disconnect();
    this.silentOutput?.disconnect();
    this.silentOutput = undefined;
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    await this.context?.close().catch(() => {});
    this.context = undefined;
    this.stream = undefined;
    this.worklet = undefined;
  }
}
