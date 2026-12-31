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
  private activeCount = 0;
  private inactiveCount = 0;
  private stable = false;
  private startAt = 0;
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
  async start() {
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error("Microphone access requires HTTPS or localhost.");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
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
      this.context = new AudioContext();
      await this.context.resume();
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
      this.startAt = performance.now();
      this.chunks = [];
      if (typeof MediaRecorder !== "undefined") {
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
      }
    } catch (e) {
      await this.stop();
      throw e;
    }
  }
  private measure(data: Measurement) {
    this.onMeasure(data);
    if (data.active) {
      this.activeCount++;
      this.inactiveCount = 0;
    } else {
      this.inactiveCount++;
      this.activeCount = 0;
    }
    if (!this.stable && this.activeCount >= 2) {
      this.stable = true;
      this.decoder.feed(true, data.at * 1000);
    } else if (this.stable && this.inactiveCount >= 2) {
      this.stable = false;
      this.decoder.feed(false, data.at * 1000);
    } else this.decoder.feed(this.stable, data.at * 1000);
  }
  update(settings: AudioSettings) {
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
    this.decoder.flush(performance.now() - this.startAt);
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
