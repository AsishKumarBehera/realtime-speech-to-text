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

// Health check — also confirms the DB connection works
app.get('/api/health', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', db: 'connected' });
});

app.use('/api/transcriptions', transcriptionRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
