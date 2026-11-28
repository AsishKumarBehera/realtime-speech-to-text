import { useCallback, useEffect, useRef, useState } from 'react';

export const TARGET_SAMPLE_RATE = 16000;
const CHUNK_MS = 100;

function micErrorMessage(err) {
  switch (err?.name) {
    case 'NotAllowedError':
      return 'Microphone permission was denied. Allow it from the address bar and try again.';
    case 'NotFoundError':
      return 'No microphone found.';
    case 'NotReadableError':
      return 'The microphone is being used by another app.';
    default:
      return err?.message || 'Could not start the microphone.';
  }
}

/**
 * Records from the mic and calls `onChunk(ArrayBuffer)` every ~100 ms
 * with 16 kHz 16-bit mono PCM.
 */
export default function useAudioRecorder({ onChunk } = {}) {
  const [status, setStatus] = useState('idle'); // idle | starting | recording | stopping
  const [error, setError] = useState('');
  const [level, setLevel] = useState(0); // 0..1 volume
  const [elapsed, setElapsed] = useState(0); // seconds

  // Refs hold values that must survive re-renders but should not cause them
  const onChunkRef = useRef(onChunk);
  const audioRef = useRef(null); // { stream, ctx, source, node, timer, startedAt, onFinal }
  const busyRef = useRef(false); // blocks double-clicks while starting/stopping
  const mountedRef = useRef(true);
  const stopRef = useRef(null);

  useEffect(() => {
    onChunkRef.current = onChunk;
  }, [onChunk]);

  const cleanup = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    audioRef.current = null;
    clearInterval(a.timer);
    a.node.port.onmessage = null;
    a.source.disconnect();
    a.node.disconnect();
    a.stream.getTracks().forEach((t) => t.stop()); // turns off the mic indicator
    a.ctx.close().catch(() => {});
  }, []);

  /** Starts the mic. Resolves true on success, false on failure (see `error`). */
  const start = useCallback(async () => {
    if (busyRef.current || audioRef.current) return false;
    busyRef.current = true;
    setError('');
    setElapsed(0);
    setStatus('starting');

    let stream;
    let ctx;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone needs HTTPS (or localhost).');
      }
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });

      ctx = new AudioContext();
      await ctx.audioWorklet.addModule('/audio-processor.js');

      const source = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, 'pcm-processor', {
        processorOptions: { targetRate: TARGET_SAMPLE_RATE, chunkMs: CHUNK_MS },
      });

      const a = { stream, ctx, source, node, startedAt: Date.now(), onFinal: null };

      node.port.onmessage = ({ data }) => {
        if (data.pcm.byteLength) onChunkRef.current?.(data.pcm);
        setLevel(data.level);
        if (data.final) a.onFinal?.();
      };

      // mic → worklet → speakers (the worklet outputs silence, so nothing is heard;
      // connecting to the destination keeps the graph running in every browser)
      source.connect(node);
      node.connect(ctx.destination);
      if (ctx.state === 'suspended') await ctx.resume();

      a.timer = setInterval(() => {
        setElapsed(Math.floor((Date.now() - a.startedAt) / 1000));
      }, 250);

      // Mic unplugged or permission revoked while recording
      stream.getAudioTracks()[0].addEventListener('ended', () => stopRef.current?.());

      audioRef.current = a;
      if (!mountedRef.current) {
        cleanup(); // user left the page while starting
        return false;
      }
      setStatus('recording');
      return true;
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
      setError(micErrorMessage(err));
      setStatus('idle');
      return false;
    } finally {
      busyRef.current = false;
    }
  }, [cleanup]);

  /** Stops recording. Resolves with the duration in seconds. */
  const stop = useCallback(async () => {
    const a = audioRef.current;
    if (!a || busyRef.current) return 0;
    busyRef.current = true;
    setStatus('stopping');

    // Ask the worklet for the last partial chunk (max wait 500 ms)
    await new Promise((resolve) => {
      a.onFinal = resolve;
      a.node.port.postMessage('flush');
      setTimeout(resolve, 500);
    });

    const durationSec = Math.round((Date.now() - a.startedAt) / 1000);
    cleanup();
    setLevel(0);
    setStatus('idle');
    busyRef.current = false;
    return durationSec;
  }, [cleanup]);

  stopRef.current = stop;

  // Release the mic if the component unmounts mid-recording
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, [cleanup]);

  return {
    status,
    isRecording: status === 'recording',
    error,
    level,
    elapsed,
    start,
    stop,
  };
}
