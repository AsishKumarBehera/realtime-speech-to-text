import 'dotenv/config';
import http from 'node:http';
import { Server } from 'socket.io';
import app, { allowedOrigins } from './app.js';
import { ensureSchema } from './config/db.js';
import { registerTranscribeSocket } from './sockets/transcribe.socket.js';

const PORT = Number(process.env.PORT) || 5000;

// Express (REST) and Socket.IO (real-time audio) share one HTTP server
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: allowedOrigins },
  maxHttpBufferSize: 1e6, // 1 MB max per message
});
registerTranscribeSocket(io);

try {
  await ensureSchema();
  console.log('Database schema ready');
} catch (err) {
  // Keep running so /api/health can report the problem
  console.error('Database not reachable at startup:', err.message);
}

server.listen(PORT, () => {
  console.log(`API + WebSocket running on port ${PORT}`);
  console.log(`Allowed origins: ${allowedOrigins.join(', ')}`);
});
