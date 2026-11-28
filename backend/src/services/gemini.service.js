import { GoogleGenAI } from '@google/genai';

// gemini-3.5-transcribe-live streams interim text while the user speaks.
// gemini-3.1-flash-live-preview also works, but only returns text after each
// sentence (and generates a spoken reply we ignore).
const MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-3.5-transcribe-live';

// UI language → BCP-47 hints for the speech model.
// 'en' hint makes Hindi words come out in Roman script ("Namaste, aaj ki...").
const LANGUAGE_HINTS = {
  'hi-en': ['hi-IN', 'en-IN'],
  hi: ['hi-IN'],
  en: ['en-IN'],
};

let ai;
function getClient() {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set on the server');
  // Live + transcription models are served from v1beta
  ai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: 'v1beta' } });
  return ai;
}

/**
 * Opens one Gemini Live session for one recording.
 * Callbacks: onInterim(text), onFinal(text, languageCode), onError(message), onClose(reason)
 */
export async function openTranscriptionSession({ language, onInterim, onFinal, onError, onClose }) {
  const languageCodes = LANGUAGE_HINTS[language]; // undefined → auto-detect

  const session = await getClient().live.connect({
    model: MODEL,
    config: {
      inputAudioTranscription: languageCodes ? { languageCodes } : {},
    },
    callbacks: {
      onmessage: (msg) => {
        const content = msg.serverContent;
        // Interim = whole current sentence so far (replaces the previous interim)
        const interim = content?.interimInputTranscription?.text;
        if (interim) onInterim(interim);
        // Final = the finished sentence, sent after a short pause in speech
        const final = content?.inputTranscription;
        if (final?.text) onFinal(final.text, final.languageCode);
      },
      onerror: (e) => onError(e?.message || 'Transcription service error'),
      onclose: (e) => onClose(e?.reason || ''),
    },
  });

  return {
    /** @param {Buffer} pcm 16 kHz 16-bit mono PCM */
    sendAudio(pcm) {
      session.sendRealtimeInput({
        audio: { data: pcm.toString('base64'), mimeType: 'audio/pcm;rate=16000' },
      });
    },
    /** Tells Gemini the mic is off so it finalises the last sentence */
    endAudio() {
      session.sendRealtimeInput({ audioStreamEnd: true });
    },
    close() {
      session.close();
    },
  };
}
