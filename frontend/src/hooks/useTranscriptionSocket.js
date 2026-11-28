import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL } from '../api/transcriptionApi.js';

/**
 * Connects to the backend over Socket.IO and keeps the live transcript:
 *   finals  — finished sentences
 *   interim — sentence currently being spoken (replaced on every update)
 */
export default function useTranscriptionSocket({ onSessionClosed } = {}) {
  const socketRef = useRef(null);
  const finalsRef = useRef([]); // mirror of `finals` that is readable right after stop()
  const onClosedRef = useRef(onSessionClosed);
  const [connected, setConnected] = useState(false);
  const [finals, setFinals] = useState([]);
  const [interim, setInterim] = useState('');

  useEffect(() => {
    onClosedRef.current = onSessionClosed;
  }, [onSessionClosed]);

  useEffect(() => {
    // WebSocket only (no long-polling fallback) — lower latency, and works
    // on hosts like Render without sticky sessions
    const socket = io(API_URL, { transports: ['websocket'] });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('interim', ({ text }) => setInterim(text));
    socket.on('final', ({ text }) => {
      finalsRef.current = [...finalsRef.current, text];
      setFinals(finalsRef.current);
      setInterim('');
    });
    socket.on('session-closed', ({ reason }) => onClosedRef.current?.(reason));

    return () => socket.disconnect();
  }, []);

  // Wraps socket.emit with an acknowledgement + timeout into a Promise
  const request = useCallback((event, payload, timeoutMs) => {
    return new Promise((resolve, reject) => {
      const socket = socketRef.current;
      if (!socket?.connected) return reject(new Error('Not connected to the server'));
      const args = payload === undefined ? [] : [payload];
      socket.timeout(timeoutMs).emit(event, ...args, (err, res) => {
        if (err) return reject(new Error('The server did not respond'));
        if (!res?.ok) return reject(new Error(res?.error || 'Request failed'));
        resolve(res);
      });
    });
  }, []);

  const reset = useCallback(() => {
    finalsRef.current = [];
    setFinals([]);
    setInterim('');
  }, []);

  const startSession = useCallback((language) => request('start', { language }, 10000), [request]);

  const sendAudio = useCallback((pcm) => {
    socketRef.current?.emit('audio', pcm);
  }, []);

  /** Resolves with the full transcript once the last sentence is finalised */
  const stopSession = useCallback(async () => {
    try {
      await request('stop', undefined, 6000);
    } finally {
      setInterim('');
    }
    return finalsRef.current.join(' ');
  }, [request]);

  return { connected, finals, interim, reset, startSession, sendAudio, stopSession, getText: () => finalsRef.current.join(' ') };
}
