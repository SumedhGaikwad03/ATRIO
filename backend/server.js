import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';

import notesRouter, { roomNotesRouter } from './routes/notes.js';
import authRouter from './routes/auth.js';
import roomRouter from './routes/rooms.js';
import taskrouter from './routes/tasks.js';

import { ALLOWED_ORIGINS } from './config/cors.js';
import { initSocket } from './socket.js';

dotenv.config();

const app = express();

// trust the first reverse proxy hop (e.g. Render) so req.ip uses the real client IP for rate limiting
app.set("trust proxy", 1);

// CORS configuration shared with Socket.io so allowed frontends stay in sync in one place
app.use(cors({
  origin: ALLOWED_ORIGINS,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

app.use(express.json());
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// Fail fast on missing critical configuration instead of serving broken DB/JWT requests
if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  console.error("Missing required MONGO_URI or JWT_SECRET environment variable");
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => {
    console.error("Mongo connection failed:", err);
    process.exit(1);
  });

// Routes
app.use('/api/notes', notesRouter);
app.use('/api/auth', authRouter);
app.use('/api/rooms', roomNotesRouter);
app.use("/api/rooms", taskrouter);
app.use('/api/rooms', roomRouter);

// 🔥 Create HTTP server (required for socket.io)
const server = http.createServer(app);

// 🔌 Initialize socket
const io = initSocket(server);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// close HTTP/Socket connections and Mongoose cleanly when the host sends SIGTERM/SIGINT (e.g. Render deploy)
const shutdown = async (signal) => {
  console.log(`Received ${signal}, shutting down gracefully...`);
  io.close();
  server.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
