# Speech to Text — Real-time Multilingual Transcription

A web app that transcribes speech **live, while you speak**, including mixed **Hindi + English (Hinglish)**. Transcripts are stored in MySQL and managed from a dashboard with full CRUD, search, and text-to-speech playback.

**Live demo:** _coming soon_

| | |
|---|---|
| **Frontend** | React 19, Vite, React Router, Socket.IO client |
| **Backend** | Node.js, Express 5, Socket.IO |
| **Database** | MySQL 8 (`mysql2`) |
| **Speech to text** | Google Gemini Live API — `gemini-3.5-transcribe-live` |
| **Text to speech** | Browser Web Speech API (`speechSynthesis`), no API key |

---

## Features

- **Real-time transcription.** Text appears about every 0.5 s while you speak. The sentence in progress is shown in grey and turns final after a short pause.
- **Multilingual.** Hinglish, Hindi or English, with an option for Roman-script output ("Namaste, aaj ki meeting…").
- **Review before saving.** After stopping you can correct the transcript, add a title, then save.
- **Dashboard with CRUD.** Create, read, update and delete transcripts, with search by title or text.
- **Text to speech.** Plays a saved transcript in a Hindi or Indian-English voice.
- **Robust audio handling.** Gives clear errors for denied or missing microphones, auto-stops after a time limit, and keeps the last words when you press Stop.

## How it works

```
 Browser                                   Node.js server                 Google
┌───────────────────────────┐            ┌──────────────────────┐       ┌──────────────┐
│ Mic → AudioWorklet         │  binary    │ Socket.IO handler    │  WS   │ Gemini Live  │
│  (48 kHz → 16 kHz PCM16)   │──chunks──► │  1 session / socket  │─────► │  transcribe  │
│                            │  100 ms    │                      │       │              │
│ Live transcript  ◄─────────│◄─interim/──│◄─────────────────────│◄──────│              │
│                            │   final    └──────────┬───────────┘       └──────────────┘
│ Dashboard (CRUD) ──REST───────────────────────────►│ Express → MySQL
└───────────────────────────┘                        ▼
                                                 transcriptions table
```

1. An **AudioWorklet** ([`audio-processor.js`](frontend/public/audio-processor.js)) runs on the browser's audio thread. It converts mic audio from the device rate (44.1/48 kHz) to **16 kHz, 16-bit mono PCM**, which is the format Gemini Live expects, and sends a 100 ms chunk at a time.
2. Chunks go to the backend over **Socket.IO** as binary frames. The browser never sees the API key.
3. The backend opens one **Gemini Live session per recording** and forwards two kinds of events:
   - `interim`: the sentence currently being spoken, replaced on every update;
   - `final`: a finished sentence, sent after a pause.
4. On **Stop**, the server signals end-of-audio and waits for the last sentence to be finalised before acknowledging, so trailing words are not lost.
5. The user reviews the text and saves it through the **REST API** to MySQL.

## Design decisions

| Decision | Why |
|---|---|
| **AudioWorklet** instead of `MediaRecorder` | `MediaRecorder` outputs compressed WebM/Opus. Gemini Live needs raw PCM. `ScriptProcessorNode` is deprecated and runs on the main thread, so it drops audio while the page renders. |
| **Sample-rate conversion in the worklet** instead of `new AudioContext({ sampleRate: 16000 })` | Firefox refuses to connect a 48 kHz mic stream to a 16 kHz context. Converting manually works in every browser. Averaging samples also acts as a simple anti-aliasing filter. |
| **Proxy audio through the backend** instead of the browser calling Gemini directly | Keeps `GEMINI_API_KEY` on the server, and lets the server enforce chunk size and session-length limits. |
| **`gemini-3.5-transcribe-live`** instead of `gemini-3.1-flash-live-preview` | Both were tested. The transcribe model streams interim text while you speak. The 3.1 model only returns text after each sentence and also generates a spoken AI reply, which costs tokens for nothing. The model can be changed with `GEMINI_LIVE_MODEL`. |
| **Socket.IO** with WebSocket-only transport | Request/response acknowledgements for `start`/`stop`, automatic reconnection, and binary support. Disabling long-polling avoids sticky-session issues on hosts like Render. |
| **`utf8mb4`** everywhere | Required to store Devanagari text correctly. |
| **Route → controller → model** layering | SQL lives only in models (parameterised queries), validation and HTTP status codes in controllers. |

## Project structure

```
├── backend/
│   ├── db/
│   │   ├── schema.sql                  # transcriptions table
│   │   └── init.js                     # npm run db:init — creates DB + table
│   └── src/
│       ├── server.js                   # HTTP server + Socket.IO
│       ├── app.js                      # Express app, CORS, routes, health check
│       ├── config/db.js                # MySQL connection pool
│       ├── routes/                     # URL → controller
│       ├── controllers/                # validation + HTTP responses
│       ├── models/                     # SQL queries
│       ├── middleware/errorHandler.js
│       ├── services/gemini.service.js  # Gemini Live session wrapper
│       └── sockets/transcribe.socket.js# start / audio / stop events
└── frontend/
    ├── public/audio-processor.js       # AudioWorklet (resample + PCM16)
    └── src/
        ├── api/transcriptionApi.js     # REST client
        ├── hooks/
        │   ├── useAudioRecorder.js     # mic → PCM chunks
        │   └── useTranscriptionSocket.js # socket + transcript state
        ├── components/                 # RecorderButton, LiveTranscript, cards, modal
        ├── pages/                      # RecordPage, DashboardPage
        └── utils/                      # text-to-speech, formatting
```

## Running locally

**Prerequisites:** Node.js 20+, MySQL 8, and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone <this-repo-url>
cd <repo-folder>

# 1. Backend
cd backend
npm install
cp .env.example .env        # then fill in DB_PASSWORD and GEMINI_API_KEY
npm run db:init             # creates the database and table
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173, allow microphone access, and start speaking.

> The browser only allows microphone access on **HTTPS** or **localhost**.

### Environment variables

**backend/.env**

| Variable | Example | Description |
|---|---|---|
| `PORT` | `5000` | Server port |
| `DB_HOST` / `DB_PORT` | `localhost` / `3306` | MySQL host |
| `DB_USER` / `DB_PASSWORD` | `root` / — | MySQL credentials |
| `DB_NAME` | `transcription_db` | Database name |
| `DB_SSL` | `true` | Enable for cloud MySQL providers that require TLS |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `GEMINI_API_KEY` | — | Google AI Studio key |
| `GEMINI_LIVE_MODEL` | `gemini-3.5-transcribe-live` | Live model used for transcription |
| `MAX_SESSION_MINUTES` | `10` | Auto-stop limit per recording |

**frontend/.env**

| Variable | Example | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000` | Backend base URL |

## API reference

### REST

| Method | Endpoint | Body / query | Response |
|---|---|---|---|
| `GET` | `/api/health` | — | `{ status, db }` |
| `GET` | `/api/transcriptions` | `?search=&limit=50&offset=0` | `200` list, newest first |
| `GET` | `/api/transcriptions/:id` | — | `200` item / `404` |
| `POST` | `/api/transcriptions` | `{ text, title?, language?, duration_sec? }` | `201` created item / `400` |
| `PUT` | `/api/transcriptions/:id` | any of `{ title, text, language }` | `200` updated item / `404` |
| `DELETE` | `/api/transcriptions/:id` | — | `204` / `404` |

### Socket.IO events

| Event | Direction | Payload |
|---|---|---|
| `start` | client → server | `{ language }`, with an acknowledgement `{ ok, error? }` |
| `audio` | client → server | binary 16 kHz PCM16 chunk (≤ 64 KB) |
| `stop` | client → server | acknowledgement `{ ok }`, sent after the last sentence is finalised |
| `interim` | server → client | `{ text }`, the current sentence so far |
| `final` | server → client | `{ text, languageCode? }`, a finished sentence |
| `session-closed` | server → client | `{ reason }` when the session ends unexpectedly or hits the time limit |

### Database schema

```sql
CREATE TABLE transcriptions (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(255) NOT NULL DEFAULT 'Untitled',
  text         TEXT NOT NULL,
  language     VARCHAR(50)  NOT NULL DEFAULT 'hi-en',
  duration_sec INT          NOT NULL DEFAULT 0,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) CHARSET=utf8mb4;
```

## Deployment

| Part | Host | Notes |
|---|---|---|
| MySQL | [Aiven](https://aiven.io) (free MySQL plan) | TLS required. Set `DB_SSL=true` and `DB_SSL_CA` to Aiven's CA certificate |
| Backend | [Render](https://render.com) (free web service) | Supports WebSockets. Root directory `backend`, start command `npm start` |
| Frontend | [Vercel](https://vercel.com) | Root directory `frontend`. `vercel.json` rewrites all routes to `index.html` for client-side routing |

- The backend creates its tables on startup (`CREATE TABLE IF NOT EXISTS`), so a new database needs no manual setup.
- `CLIENT_URL` on the backend must be the exact frontend URL, or the browser blocks the requests (CORS).
- The Render free tier sleeps after 15 minutes without traffic, so the first request afterwards can take about 50 seconds while the server wakes up.

## Known limitations and next steps

- **No authentication.** All users share one history. Next step: user accounts, with `user_id` on each transcript.
- **Script choice.** In Hinglish mode, English words are written in Devanagari (प्लीज). The "Roman-script" option writes everything in Latin script. Fully mixed-script output would need a custom vocabulary or a post-processing step.
- **Quota protection.** Anyone who can reach the deployed backend can use the Gemini quota. Next step: rate limiting per IP or user.
- **No automated tests yet.** The audio pipeline and the socket flow were verified with generated Hinglish speech streamed in real time. Next step: Jest/Supertest for the API and a mocked Gemini session for the socket handler.
