export const LANGUAGES = [
  { value: 'hi-en', label: 'Hinglish (Hindi + English)' },
  { value: 'hi', label: 'Hindi' },
  { value: 'en', label: 'English' },
  { value: 'other', label: 'Other' },
];

export const languageLabel = (value) =>
  LANGUAGES.find((l) => l.value === value)?.label || value;

export function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
