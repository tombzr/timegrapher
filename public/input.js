class Input extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(2048);
    this.i = 0;
  }
  process(inputs) {
    const channel = inputs[0][0];
    if (channel)
      for (const x of channel) {
        this.buf[this.i++] = x;
        if (this.i === this.buf.length) {
          this.port.postMessage(this.buf);
          this.i = 0;
        }
      }
    return true;
  }
}
registerProcessor("watch-input", Input);
