import * as Transcription from '../models/transcription.model.js';

// Express 5 forwards errors from async handlers to errorHandler automatically.

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ message: 'Invalid id' });
    return null;
  }
  return id;
}

export async function list(req, res) {
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const offset = Number(req.query.offset) || 0;
  const search = (req.query.search || '').trim();
  const rows = await Transcription.findAll({ search, limit, offset });
  res.json(rows);
}

export async function getOne(req, res) {
  const id = parseId(req, res);
  if (!id) return;
  const row = await Transcription.findById(id);
  if (!row) return res.status(404).json({ message: 'Transcription not found' });
  res.json(row);
}

export async function create(req, res) {
  const { title, text, language, duration_sec } = req.body || {};
  if (!text || !text.trim()) {
    return res.status(400).json({ message: 'text is required' });
  }
  const row = await Transcription.create({
    title: title?.trim(),
    text: text.trim(),
    language,
    duration_sec: Number(duration_sec) || 0,
  });
  res.status(201).json(row);
}

export async function update(req, res) {
  const id = parseId(req, res);
  if (!id) return;
  const { title, text, language } = req.body || {};
  if (text !== undefined && !text.trim()) {
    return res.status(400).json({ message: 'text cannot be empty' });
  }
  const row = await Transcription.update(id, {
    title: title?.trim(),
    text: text?.trim(),
    language,
  });
  if (!row) return res.status(404).json({ message: 'Transcription not found' });
  res.json(row);
}

export async function remove(req, res) {
  const id = parseId(req, res);
  if (!id) return;
  const deleted = await Transcription.remove(id);
  if (!deleted) return res.status(404).json({ message: 'Transcription not found' });
  res.status(204).end();
}
