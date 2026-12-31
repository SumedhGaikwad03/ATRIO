import http from "node:http";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import { ALLOWED_ORIGINS } from "./config/cors.js";
import { loadEnv } from "./config/env.js";
import authRouter from "./routes/auth.js";
import notesRouter, { roomNotesRouter } from "./routes/notes.js";
import roomRouter from "./routes/rooms.js";
import taskRouter from "./routes/tasks.js";
import { initSocket } from "./socket.js";
import type { HealthResponse } from "./types/contracts/index.js";

export function createApp(): express.Express {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    cors({
      origin: ALLOWED_ORIGINS,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    })
  );

  app.use(express.json());
  app.get("/api/health", (_req, res) => {
    const payload: HealthResponse = { status: "ok" };
    res.status(200).json(payload);
  });

  app.use("/api/notes", notesRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/rooms", roomNotesRouter);
  app.use("/api/rooms", taskRouter);
  app.use("/api/rooms", roomRouter);

  return app;
}

const isEntryModule = process.argv[1]?.endsWith("server.js") ||
  process.argv[1]?.endsWith("server.ts");

if (isEntryModule) {
  const env = loadEnv();

  mongoose
    .connect(env.mongoUri)
    .then(() => console.log("MongoDB connected"))
    .catch((err) => {
      console.error("Mongo connection failed:", err);
      process.exit(1);
    });

  const app = createApp();
  const server = http.createServer(app);
  const io = initSocket(server);

  server.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
  });

  const shutdown = (signal: NodeJS.Signals) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    io.close();
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
