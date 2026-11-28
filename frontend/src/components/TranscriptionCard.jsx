import { useState } from 'react';
import { formatDate, formatDuration, languageLabel } from '../utils/format.js';

export default function TranscriptionCard({ item, isPlaying, onPlay, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = item.text.length > 220;

  return (
    <article className="card">
      <div className="card-head">
        <h3>{item.title}</h3>
        <span className="badge">{languageLabel(item.language)}</span>
      </div>

      <p className={`card-text ${expanded ? '' : 'clamped'}`}>{item.text}</p>
      {isLong && (
        <button className="link" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}

      <div className="card-foot">
        <span className="muted">
          {formatDate(item.created_at)}
          {item.duration_sec > 0 && ` · ${formatDuration(item.duration_sec)}`}
        </span>
        <div className="actions">
          <button className="btn small" onClick={onPlay}>{isPlaying ? '⏹ Stop' : '🔊 Play'}</button>
          <button className="btn small" onClick={() => navigator.clipboard.writeText(item.text)}>Copy</button>
          <button className="btn small" onClick={onEdit}>Edit</button>
          <button className="btn small danger" onClick={onDelete}>Delete</button>
        </div>
      </div>
    </article>
  );
}
