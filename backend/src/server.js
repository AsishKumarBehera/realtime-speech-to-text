import 'dotenv/config';
import http from 'node:http';
import { Server } from 'socket.io';
import app, { allowedOrigins } from './app.js';
import { registerTranscribeSocket } from './sockets/transcribe.socket.js';

const PORT = Number(process.env.PORT) || 5000;

// Express (REST) and Socket.IO (real-time audio) share one HTTP server
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: allowedOrigins },
  maxHttpBufferSize: 1e6, // 1 MB max per message
});
registerTranscribeSocket(io);

server.listen(PORT, () => {
  console.log(`API + WebSocket running on http://localhost:${PORT}`);
});
