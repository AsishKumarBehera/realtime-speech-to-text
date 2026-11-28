// AudioWorklet — runs on the browser's audio thread, not the main JS thread.
//
// Input : mic audio as Float32 samples at the device rate (usually 48000 or 44100 Hz)
// Output: 16-bit PCM at 16000 Hz, posted to the main thread in ~100 ms chunks
//         (this is the format the Gemini Live API expects)
//
// `sampleRate`, `AudioWorkletProcessor` and `registerProcessor` are globals
// that the browser provides inside an AudioWorklet.

class PCMProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const { targetRate = 16000, chunkMs = 100 } = options.processorOptions || {};

    // e.g. 48000 / 16000 = 3  → average every 3 input samples into 1 output sample
    this.ratio = sampleRate / targetRate;
    this.chunkSize = Math.round((targetRate * chunkMs) / 1000); // 1600 samples = 100 ms

    this.buffer = new Int16Array(this.chunkSize);
    this.length = 0;

    // downsampling state (kept between process() calls)
    this.acc = 0;
    this.count = 0;
    this.phase = 0;

    this.sumSquares = 0; // for the volume meter

    this.port.onmessage = (e) => {
      if (e.data === 'flush') this.emit(true);
    };
  }

  // Called by the browser for every 128-sample block of audio
  process(inputs) {
    const channel = inputs[0]?.[0]; // first input, first channel (mono)
    if (channel) {
      for (let i = 0; i < channel.length; i++) {
        this.acc += channel[i];
        this.count++;
        this.phase++;
        // Averaging the samples in each step works as a simple low-pass filter,
        // which reduces aliasing compared to just dropping samples.
        if (this.phase >= this.ratio) {
          this.phase -= this.ratio;
          this.write(this.acc / this.count);
          this.acc = 0;
          this.count = 0;
        }
      }
    }
    return true; // keep the processor alive
  }

  write(sample) {
    const s = Math.max(-1, Math.min(1, sample));
    this.sumSquares += s * s;
    // Float [-1, 1] → Int16 [-32768, 32767]
    this.buffer[this.length++] = s < 0 ? s * 0x8000 : s * 0x7fff;
    if (this.length === this.chunkSize) this.emit(false);
  }

  emit(final) {
    const pcm = this.buffer.slice(0, this.length).buffer;
    const level = this.length ? Math.sqrt(this.sumSquares / this.length) : 0; // RMS
    // Transfer the ArrayBuffer (zero-copy) instead of cloning it
    this.port.postMessage({ pcm, level, final }, [pcm]);
    this.length = 0;
    this.sumSquares = 0;
  }
}

registerProcessor('pcm-processor', PCMProcessor);
