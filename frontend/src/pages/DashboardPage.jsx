import { useEffect, useState } from 'react';
import {
  createTranscription,
  deleteTranscription,
  errorMessage,
  getTranscriptions,
  updateTranscription,
} from '../api/transcriptionApi.js';
import TranscriptionCard from '../components/TranscriptionCard.jsx';
import TranscriptionModal from '../components/TranscriptionModal.jsx';
import { speak, stopSpeaking } from '../utils/speak.js';

export default function DashboardPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalItem, setModalItem] = useState(null); // null = closed, {} = create, item = edit
  const [playingId, setPlayingId] = useState(null);

  // READ — refetch when search changes (debounced 300ms)
  useEffect(() => {
    let ignore = false; // avoids showing results of an older, slower request
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await getTranscriptions({ search });
        if (!ignore) {
          setItems(data);
          setError('');
        }
      } catch (err) {
        if (!ignore) setError(errorMessage(err));
      } finally {
        if (!ignore) setLoading(false);
      }
    }, 300);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [search]);

  // Stop any speech when leaving the page
  useEffect(() => stopSpeaking, []);

  // CREATE + UPDATE
  async function handleSave(form) {
    try {
      if (modalItem?.id) {
        const updated = await updateTranscription(modalItem.id, form);
        setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      } else {
        const created = await createTranscription(form);
        setItems((prev) => [created, ...prev]);
      }
    } catch (err) {
      throw new Error(errorMessage(err)); // shown inside the modal
    }
  }

  // DELETE
  async function handleDelete(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    try {
      await deleteTranscription(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function handlePlay(item) {
    if (playingId === item.id) {
      stopSpeaking();
      setPlayingId(null);
      return;
    }
    const started = speak(item.text, item.language, () => setPlayingId(null));
    if (started) setPlayingId(item.id);
    else setError('Text to speech is not supported in this browser');
  }

  return (
    <section>
      <div className="page-head">
        <h1>Transcription history</h1>
        <button className="btn primary" onClick={() => setModalItem({})}>+ New</button>
      </div>

      <input
        className="search"
        type="search"
        placeholder="Search by title or text…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : items.length === 0 ? (
        <p className="empty">
          {search ? 'No transcriptions match your search.' : 'No transcriptions yet. Record one or click “+ New”.'}
        </p>
      ) : (
        <div className="list">
          {items.map((item) => (
            <TranscriptionCard
              key={item.id}
              item={item}
              isPlaying={playingId === item.id}
              onPlay={() => handlePlay(item)}
              onEdit={() => setModalItem(item)}
              onDelete={() => handleDelete(item)}
            />
          ))}
        </div>
      )}

      {modalItem && (
        <TranscriptionModal
          initial={modalItem}
          onSave={handleSave}
          onClose={() => setModalItem(null)}
        />
      )}
    </section>
  );
}
