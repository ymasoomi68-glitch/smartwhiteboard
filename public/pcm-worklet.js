/* صدا را در رشتهٔ صوتی می‌گیرد و مستقیم به Worker کدگذار می‌فرستد (مشغول بودن صفحه اثری ندارد) */
class PcmTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(2048); this.n = 0; this.out = null; this.paused = false; this.done = false;
    this.port.onmessage = (e) => {
      if (e.data.port) { this.out = e.data.port; return; }
      this.send();
      if (e.data.cmd === 'pause') this.paused = true;
      if (e.data.cmd === 'resume') this.paused = false;
      if (e.data.cmd === 'stop') this.done = true;
      if (this.out) this.out.postMessage({ cmd: e.data.cmd });
    };
  }
  send() {
    if (this.n && this.out) { const data = this.buf.slice(0, this.n); this.out.postMessage({ data }, [data.buffer]); }
    this.n = 0;
  }
  process(inputs) {
    if (this.done) return false;
    const ch = inputs[0] && inputs[0][0];
    if (ch && !this.paused) {
      if (this.n + ch.length > this.buf.length) this.send();
      this.buf.set(ch, this.n); this.n += ch.length;
    }
    return true;
  }
}
registerProcessor('pcm-tap', PcmTap);
