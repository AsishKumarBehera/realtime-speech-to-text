import { formatDuration } from '../utils/format.js';

const LABELS = {
  idle: 'Tap to start speaking',
  starting: 'Starting microphone…',
  recording: 'Listening… tap to stop',
  stopping: 'Stopping…',
};

export default function RecorderButton({ status, level, elapsed, onStart, onStop, disabled }) {
  const recording = status === 'recording';
  const busy = status === 'starting' || status === 'stopping';
  // Speech RMS is usually 0.01–0.3, so scale it up for a visible bar
  const percent = Math.min(100, Math.round(level * 300));

  return (
    <div className="recorder">
      <button
        className={`mic-btn ${recording ? 'recording' : ''}`}
        onClick={recording ? onStop : onStart}
        disabled={busy || disabled}
        aria-label={recording ? 'Stop recording' : 'Start recording'}
      >
        {recording ? '■' : '🎙️'}
      </button>
      <p className="recorder-label">{LABELS[status]}</p>
      <p className="timer">{formatDuration(elapsed)}</p>
      <div className="meter" aria-hidden="true">
        <div className="meter-fill" style={{ width: `${recording ? percent : 0}%` }} />
      </div>
    </div>
  );
}
