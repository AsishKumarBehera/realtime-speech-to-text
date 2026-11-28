import { openTranscriptionSession } from '../services/gemini.service.js';

const MAX_SESSION_MS = Number(process.env.MAX_SESSION_MINUTES || 10) * 60 * 1000;
const MAX_CHUNK_BYTES = 64 * 1024; // a 100 ms chunk is 3.2 KB
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/*
 * Client → server
 *   'start' { language }, ack({ ok, error })   open a Gemini session
 *   'audio' <binary PCM chunk>                 stream audio
 *   'stop'  ack({ ok })                        finish and wait for last sentence
 *
 * Server → client
 *   'interim' { text }                         current sentence (updates live)
 *   'final'   { text, languageCode }           finished sentence
 *   'session-closed' { reason }                session ended unexpectedly
 */
export function registerTranscribeSocket(io) {
  io.on('connection', (socket) => {
    let live = null; // current Gemini session wrapper
    let pendingInterim = ''; // spoken text not yet finalised
    let onFinalWaiter = null;
    let maxTimer = null;
    let closingOnPurpose = false;

    function closeSession() {
      clearTimeout(maxTimer);
      if (!live) return;
      closingOnPurpose = true;
      live.close();
      live = null;
    }

    socket.on('start', async ({ language } = {}, ack = () => {}) => {
      closeSession(); // one session per socket
      pendingInterim = '';
      closingOnPurpose = false;
      try {
        const session = await openTranscriptionSession({
          language,
          onInterim: (text) => {
            pendingInterim = text;
            socket.emit('interim', { text });
          },
          onFinal: (text, languageCode) => {
            pendingInterim = '';
            socket.emit('final', { text, languageCode });
            onFinalWaiter?.();
          },
          onError: (message) => console.error(`[${socket.id}] Gemini error:`, message),
          onClose: (reason) => {
            if (live !== session || closingOnPurpose) return;
            live = null;
            clearTimeout(maxTimer);
            socket.emit('session-closed', { reason: reason || 'Transcription service disconnected' });
          },
        });
        live = session;
        maxTimer = setTimeout(() => {
          closeSession();
          socket.emit('session-closed', { reason: 'Maximum recording length reached' });
        }, MAX_SESSION_MS);
        ack({ ok: true });
      } catch (err) {
        console.error(`[${socket.id}] Could not start session:`, err.message);
        ack({ ok: false, error: 'Could not connect to the transcription service' });
      }
    });

    socket.on('audio', (chunk) => {
      if (!live || !Buffer.isBuffer(chunk) || chunk.length > MAX_CHUNK_BYTES) return;
      live.sendAudio(chunk);
    });

    socket.on('stop', async (ack = () => {}) => {
      if (!live) return ack({ ok: true });
      const session = live;
      session.endAudio();

      // Give Gemini a moment to transcribe the last words, then wait
      // (up to 2.5 s) for the last sentence to be finalised.
      await sleep(600);
      if (pendingInterim) {
        await new Promise((resolve) => {
          onFinalWaiter = resolve;
          setTimeout(resolve, 2500);
        });
        onFinalWaiter = null;
      }
      // Never lose words: promote leftover interim text to a final sentence
      if (pendingInterim) {
        socket.emit('final', { text: pendingInterim });
        pendingInterim = '';
      }
      if (live === session) closeSession();
      ack({ ok: true });
    });

    socket.on('disconnect', closeSession);
  });
}
