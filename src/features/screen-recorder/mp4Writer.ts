import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

/** ساخت هم‌زمانِ MP4 آمادهٔ شاد: H.264 (main) با نرخ فریم ثابت + AAC تک‌کاناله، فهرست در ابتدای فایل */
const VIDEO = 'avc1.4d401f', AUDIO = 'mp4a.40.2';
export const SHAD_RATE = 44100;
export interface Mp4Config { width: number; height: number; fps: number; videoKbps: number; audioKbps: number; audio: boolean }

const videoConfig = (c: Mp4Config): VideoEncoderConfig => ({ codec: VIDEO, width: c.width, height: c.height, framerate: c.fps, bitrate: c.videoKbps * 1000, avc: { format: 'avc' } });
const audioConfig = (c: Mp4Config): AudioEncoderConfig => ({ codec: AUDIO, sampleRate: SHAD_RATE, numberOfChannels: 1, bitrate: c.audioKbps * 1000 });

/** آیا این مرورگر می‌تواند فایل را مستقیم بسازد؟ (وگرنه: ضبط WebM و تبدیل خودکار) */
export async function canWriteMp4(c: Mp4Config): Promise<boolean> {
  try {
    if (typeof VideoEncoder === 'undefined' || !(await VideoEncoder.isConfigSupported(videoConfig(c))).supported) return false;
    if (!c.audio) return true;
    if (typeof AudioEncoder === 'undefined' || !('MediaStreamTrackProcessor' in window)) return false;
    return !!(await AudioEncoder.isConfigSupported(audioConfig(c))).supported;
  } catch { return false; }
}

export class Mp4Writer {
  private muxer: Muxer<ArrayBufferTarget>;
  private video: VideoEncoder;
  private audio?: AudioEncoder;
  private reader?: ReadableStreamDefaultReader<AudioData>;
  private next = 0; private lastKey = -Infinity; private audioUs = 0; private closed = false;
  paused = false;

  constructor(private c: Mp4Config, onBytes: (n: number) => void, onError: () => void, track?: MediaStreamTrack) {
    this.muxer = new Muxer({
      target: new ArrayBufferTarget(), fastStart: 'in-memory', firstTimestampBehavior: 'offset',
      video: { codec: 'avc', width: c.width, height: c.height },
      ...(c.audio && track ? { audio: { codec: 'aac' as const, numberOfChannels: 1, sampleRate: SHAD_RATE } } : {}),
    });
    this.video = new VideoEncoder({
      output: (chunk, meta) => { this.muxer.addVideoChunk(chunk, meta); onBytes(chunk.byteLength); },
      error: onError,
    });
    this.video.configure(videoConfig(c));
    if (c.audio && track) {
      this.audio = new AudioEncoder({
        // زمان صدا پشت‌سرهم شمرده می‌شود تا مکث‌ها در فایل فاصله نیندازند
        output: (chunk, meta) => { this.muxer.addAudioChunk(chunk, meta, this.audioUs); this.audioUs += chunk.duration ?? (1024e6 / SHAD_RATE); onBytes(chunk.byteLength); },
        error: onError,
      });
      this.audio.configure(audioConfig(c));
      const Processor = (window as unknown as { MediaStreamTrackProcessor: new (o: { track: MediaStreamTrack }) => { readable: ReadableStream<AudioData> } }).MediaStreamTrackProcessor;
      this.reader = new Processor({ track }).readable.getReader();
      void this.pump();
    }
  }

  private async pump() {
    for (;;) {
      const { value, done } = await this.reader!.read().catch(() => ({ value: undefined, done: true }));
      if (done || !value) return;
      if (!this.paused && !this.closed && this.audio?.state === 'configured') this.audio.encode(value);
      value.close();
    }
  }

  /** فریم‌های لازم تا زمان seconds را از بوم می‌سازد (نرخ ثابت) */
  frame(canvas: HTMLCanvasElement, seconds: number) {
    if (this.closed || this.video.state !== 'configured') return;
    const last = Math.floor(seconds * this.c.fps + 0.5);
    if (last - this.next > this.c.fps * 2) this.next = last; // پس از وقفهٔ طولانی، فریم‌ها انباشته نشوند
    while (this.next <= last && this.video.encodeQueueSize < 15) {
      const f = new VideoFrame(canvas, { timestamp: Math.round((this.next * 1e6) / this.c.fps), duration: Math.round(1e6 / this.c.fps) });
      const key = this.next - this.lastKey >= this.c.fps * 5;
      if (key) this.lastKey = this.next;
      this.video.encode(f, { keyFrame: key });
      f.close();
      this.next++;
    }
  }

  async finish(): Promise<Blob> {
    this.closed = true;
    void this.reader?.cancel().catch(() => undefined);
    await this.video.flush();
    if (this.audio) await this.audio.flush();
    this.muxer.finalize();
    this.dispose();
    return new Blob([this.muxer.target.buffer], { type: 'video/mp4' });
  }

  dispose() {
    this.closed = true;
    void this.reader?.cancel().catch(() => undefined);
    if (this.video.state !== 'closed') this.video.close();
    if (this.audio && this.audio.state !== 'closed') this.audio.close();
  }
}
