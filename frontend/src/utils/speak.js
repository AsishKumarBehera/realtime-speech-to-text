// Text to Speech using the browser's built-in Web Speech API (free, no key).
const VOICE_LANG = { 'hi-en': 'hi-IN', hi: 'hi-IN', en: 'en-IN' };

export const ttsSupported = () => 'speechSynthesis' in window;

export function speak(text, language, onEnd) {
  if (!ttsSupported()) return false;
  const synth = window.speechSynthesis;
  synth.cancel(); // stop anything already playing

  const lang = VOICE_LANG[language] || 'en-IN';
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices();
  utterance.voice =
    voices.find((v) => v.lang === lang) ||
    voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) ||
    null;
  utterance.lang = lang;
  utterance.onend = onEnd;
  utterance.onerror = onEnd;
  synth.speak(utterance);
  return true;
}

export const stopSpeaking = () => window.speechSynthesis?.cancel();
