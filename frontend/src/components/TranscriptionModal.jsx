import { useEffect, useState } from 'react';
import { LANGUAGES } from '../utils/format.js';

// Used for both "Create" (initial has no id) and "Edit".
export default function TranscriptionModal({ initial, onSave, onClose }) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState({
    title: initial?.title || '',
    text: initial?.text || '',
    language: initial?.language || 'hi-en',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Close on Escape key
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.text.trim()) return setError('Text is required');
    setSaving(true);
    setError('');
    try {
      await onSave(form);
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2>{isEdit ? 'Edit transcription' : 'New transcription'}</h2>

        <label>
          Title
          <input value={form.title} onChange={update('title')} placeholder="Untitled" maxLength={255} />
        </label>

        <label>
          Language
          <select value={form.language} onChange={update('language')}>
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
        </label>

        <label>
          Text
          <textarea value={form.text} onChange={update('text')} rows={8} autoFocus />
        </label>

        {error && <p className="error">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
