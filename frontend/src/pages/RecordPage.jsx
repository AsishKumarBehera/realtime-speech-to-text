import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createTranscription, errorMessage } from '../api/transcriptionApi.js';
import LiveTranscript from '../components/LiveTranscript.jsx';
import RecorderButton from '../components/RecorderButton.jsx';
import useAudioRecorder from '../hooks/useAudioRecorder.js';
import useTranscriptionSocket from '../hooks/useTranscriptionSocket.js';

const LANGUAGE_OPTIONS = [
  { value: 'hi-en', label: 'Hinglish (Hindi + English)' },
  { value: 'hi', label: 'Hindi' },
  { value: 'en', label: 'English / Roman-script Hinglish' },
];

export default function RecordPage() {
  const [language, setLanguage] = useState('hi-en');
  const [phase, setPhase] = useState('idle'); // idle | connecting | live | finishing | review
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({ title: '', text: '', duration: 0 });
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const finishingRef = useRef(false);

  // Declared before the socket hook so the server can stop us mid-recording
  const finishRef = useRef(null);
  const handleSessionClosed = useCallback((reason) => {
    setError(reason);
    finishRef.current?.({ sessionAlreadyClosed: true });
  }, []);

  const transcript = useTranscriptionSocket({ onSessionClosed: handleSessionClosed });
  const recorder = useAudioRecorder({ onChunk: transcript.sendAudio });

  async function handleStart() {
    setError('');
    setSavedId(null);
    transcript.reset();
    setPhase('connecting');
    try {
      await transcript.startSession(language); // open Gemini session first…
    } catch (err) {
      setError(err.message);
      setPhase('idle');
      return;
    }
    const micOk = await recorder.start(); // …then turn on the mic
    if (!micOk) {
      transcript.stopSession().catch(() => {});
      setPhase('idle');
      return;
    }
    setPhase('live');
  }

  async function finish({ sessionAlreadyClosed = false } = {}) {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setPhase('finishing');
    const duration = await recorder.stop();
    let text = transcript.getText();
    if (!sessionAlreadyClosed) {
      try {
        text = await transcript.stopSession();
      } catch (err) {
        setError(err.message);
      }
    }
    setDraft({ title: '', text, duration });
    setPhase(text ? 'review' : 'idle');
    if (!text) setError((e) => e || 'No speech was detected. Try again and speak clearly.');
    finishingRef.current = false;
  }
  finishRef.current = finish;

  async function handleSave() {
    if (!draft.text.trim()) return setError('Text cannot be empty');
    setSaving(true);
    setError('');
    try {
      const saved = await createTranscription({
        title: draft.title.trim() || `Recording ${new Date().toLocaleString('en-IN')}`,
        text: draft.text,
        language,
        duration_sec: draft.duration,
      });
      setSavedId(saved.id);
      transcript.reset();
      setPhase('idle');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function handleDiscard() {
    transcript.reset();
    setPhase('idle');
  }

  const recorderStatus =
    phase === 'connecting' ? 'starting' : phase === 'finishing' ? 'stopping' : recorder.status;

  return (
    <section>
      <div className="page-head">
        <h1>Live transcription</h1>
        <span className={`conn ${transcript.connected ? 'on' : 'off'}`}>
          {transcript.connected ? 'Connected' : 'Connecting to server…'}
        </span>
      </div>

      <label className="lang-select">
        Spoken language
        <select value={language} onChange={(e) => setLanguage(e.target.value)} disabled={phase !== 'idle' && phase !== 'review'}>
          {LANGUAGE_OPTIONS.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
      </label>

      <RecorderButton
        status={recorderStatus}
        level={recorder.level}
        elapsed={recorder.elapsed}
        onStart={handleStart}
        onStop={() => finish()}
        disabled={!transcript.connected || phase === 'review'}
      />

      {(error || recorder.error) && <p className="error">{error || recorder.error}</p>}

      {savedId && (
        <p className="success">
          Saved to history ✓ <Link to="/dashboard">Open dashboard</Link>
        </p>
      )}

      {phase === 'review' ? (
        <div className="review">
          <h3>Review &amp; save</h3>
          <label>
            Title
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Untitled recording"
              maxLength={255}
            />
          </label>
          <label>
            Transcript (you can correct it before saving)
            <textarea
              rows={6}
              value={draft.text}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            />
          </label>
          <div className="modal-actions">
            <button className="btn" onClick={handleDiscard} disabled={saving}>Discard</button>
            <button className="btn primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save to history'}
            </button>
          </div>
        </div>
      ) : (
        <LiveTranscript finals={transcript.finals} interim={transcript.interim} active={phase === 'live'} />
      )}
    </section>
  );
}
