import express from 'express';
import cors from 'cors';
import pool from './config/db.js';
import transcriptionRoutes from './routes/transcription.routes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

export const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, '')) // "https://x.vercel.app/" → "https://x.vercel.app"
  .filter(Boolean);

const app = express();

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' }));

// Health check — also confirms the DB connection works.
// On failure it returns only the error *code* (e.g. ER_ACCESS_DENIED_ERROR),
// never hostnames or credentials, so deployment problems can be diagnosed.
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    console.error('Health check DB error:', err.message);
    res.status(503).json({ status: 'error', db: 'disconnected', code: err.code || 'UNKNOWN' });
  }
});

app.use('/api/transcriptions', transcriptionRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
