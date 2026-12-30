class DesktopTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Int16Array(4096);
    this.offset = 0;
    this.port.onmessage = () => {
      this.flush(currentFrame);
      this.port.postMessage(null);
    };
  }
  flush(end) {
    if (!this.offset) return;
    const samples = this.buffer.slice(0, this.offset);
    this.port.postMessage({ start: end - this.offset / 2, samples }, [samples.buffer]);
    this.offset = 0;
  }
  process(inputs, outputs) {
    const [l, r = l] = inputs[0];
    const count = outputs[0][0].length;
    for (let i = 0; i < count; i++) {
      this.buffer[this.offset++] = Math.max(-32768, Math.min(32767, (l?.[i] || 0) * 32768));
      this.buffer[this.offset++] = Math.max(-32768, Math.min(32767, (r?.[i] || 0) * 32768));
    }
    if (this.offset === this.buffer.length) this.flush(currentFrame + count);
    return true;
  }
}
registerProcessor('desktop-tap', DesktopTap);
