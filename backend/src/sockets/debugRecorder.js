// Development-only helper: saves what the server received for each recording
// (WAV audio + JSON stats/events) to backend/debug-audio/.
// Enable with DEBUG_AUDIO=true in backend/.env. Never enable in production.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../debug-audio');
const SAMPLE_RATE = 16000;
export const debugEnabled = () => process.env.DEBUG_AUDIO === 'true';

function wavHeader(dataLength) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + dataLength, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(SAMPLE_RATE, 24);
  h.writeUInt32LE(SAMPLE_RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(dataLength, 40);
  return h;
}

export function createDebugRecorder(meta) {
  const startedAt = Date.now();
  const chunks = [];
  const events = [];
  const chunkSizes = new Map();
  let firstChunkAt = null;
  let lastChunkAt = null;
  const t = () => ((Date.now() - startedAt) / 1000).toFixed(2);

  return {
    addAudio(buf) {
      firstChunkAt ??= Date.now();
      lastChunkAt = Date.now();
      chunks.push(Buffer.from(buf));
      chunkSizes.set(buf.length, (chunkSizes.get(buf.length) || 0) + 1);
    },
    event(type, data) {
      events.push({ t: t(), type, ...data });
    },
    save() {
      const pcm = Buffer.concat(chunks);
      const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));

      // Loudness stats, in 100 ms windows
      let peak = 0;
      let clipped = 0;
      let sumSq = 0;
      const windowRms = [];
      for (let i = 0; i < samples.length; i += 1600) {
        let w = 0;
        const end = Math.min(i + 1600, samples.length);
        for (let j = i; j < end; j++) {
          const s = samples[j] / 32768;
          const a = Math.abs(s);
          if (a > peak) peak = a;
          if (a > 0.99) clipped++;
          w += s * s;
        }
        sumSq += w;
        windowRms.push(Math.sqrt(w / (end - i)));
      }
      const toDb = (x) => (x > 0 ? Math.round(20 * Math.log10(x)) : -120);
      const sorted = [...windowRms].sort((a, b) => a - b);
      const audioSeconds = samples.length / SAMPLE_RATE;
      const streamSeconds = firstChunkAt ? (lastChunkAt - firstChunkAt) / 1000 + 0.1 : 0;

      const stats = {
        ...meta,
        savedAt: new Date().toISOString(),
        chunks: chunks.length,
        chunkSizes: Object.fromEntries(chunkSizes),
        audioSeconds: +audioSeconds.toFixed(2),
        // If these two differ a lot, the browser's sample-rate conversion is wrong
        wallClockSecondsOfStreaming: +streamSeconds.toFixed(2),
        speedRatio: streamSeconds ? +(audioSeconds / streamSeconds).toFixed(3) : null,
        peakDb: toDb(peak),
        averageDb: toDb(Math.sqrt(sumSq / (samples.length || 1))),
        loudest10PercentDb: toDb(sorted[Math.floor(sorted.length * 0.9)] || 0),
        quietest10PercentDb: toDb(sorted[Math.floor(sorted.length * 0.1)] || 0),
        clippedSamples: clipped,
        finals: events.filter((e) => e.type === 'final').map((e) => e.text),
        events,
      };

      fs.mkdirSync(DIR, { recursive: true });
      const name = new Date(startedAt).toISOString().replace(/[:.]/g, '-');
      fs.writeFileSync(path.join(DIR, `${name}.wav`), Buffer.concat([wavHeader(pcm.length), pcm]));
      fs.writeFileSync(path.join(DIR, `${name}.json`), JSON.stringify(stats, null, 2));
      console.log(`[debug] saved debug-audio/${name}.wav (${audioSeconds.toFixed(1)}s, avg ${stats.averageDb} dB)`);
    },
  };
}
