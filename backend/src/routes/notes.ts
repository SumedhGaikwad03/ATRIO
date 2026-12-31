import express, { type Request, type Response } from "express";
import mongoose from "mongoose";
import { toNoteDTO } from "../mappers/dto.js";
import authMiddleware from "../middleware/auth.js";
import Note from "../models/note.js";
import type { PopulatedRoomMember } from "../models/room.js";
import { recordRoomActivity } from "../realtime/activityStore.js";
import { getIO } from "../socket.js";
import { createNoteBodySchema, updateNoteBodySchema } from "../types/contracts/index.js";
import assertRoomMember from "../utils/verifyRoomMember.js";

const router = express.Router();

// Room-scoped note listing lives alongside note CRUD here while mounting on /api/rooms/:roomId/notes.
export const roomNotesRouter = express.Router();

roomNotesRouter.get(
  "/:roomId/notes",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      const { roomId } = req.params;
      const { error } = await assertRoomMember(roomId, req.userId, { lean: true });
      if (error) {
        return res.status(error.status).json({ message: error.message });
      }

      const notes = await Note.find({ room: roomId })
        .populate<{ user: PopulatedRoomMember }>("user", "username")
        .sort({ createdAt: -1 });

      return res.json(notes.map(toNoteDTO));
    } catch (error) {
      console.error("Error fetching notes:", error);
      return res.status(500).json({ message: "Error fetching notes" });
    }
  }
);

router.post("/add", authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const parsed = createNoteBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message || "Title and content are required",
      });
    }

    const { title, content, roomId } = parsed.data;

    const { room, error } = await assertRoomMember(roomId, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    const note = await Note.create({
      title,
      content,
      user: req.userId,
      room: roomId,
      ...(room?.isDemo && room.demoExpiresAt
        ? { isDemo: true, demoExpiresAt: room.demoExpiresAt }
        : {}),
    });

    const populatedNote = await note.populate<{ user: PopulatedRoomMember }>(
      "user",
      "username"
    );
    const noteDto = toNoteDTO(populatedNote);

    const io = getIO();
    const roomKey = String(roomId);
    io.to(roomKey).emit("note_created", noteDto);

    const actorName = req.user?.username || populatedNote.user.username || "Someone";
    recordRoomActivity(io, roomKey, {
      kind: "success",
      category: "note",
      actorUsername: actorName,
      message: `${actorName} created note "${noteDto.title}"`,
    });

    return res.status(201).json(noteDto);
  } catch (error) {
    console.error("Error adding note:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.put(
  "/update/:id",
  authMiddleware,
  async (req: Request<{ id: string }>, res: Response) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid note ID" });
      }

      const note = await Note.findById(id);
      if (!note) {
        return res.status(404).json({ message: "Note not found" });
      }

      const { error } = await assertRoomMember(note.room, req.userId, { lean: true });
      if (error) {
        return res.status(error.status).json({ message: error.message });
      }

      const parsed = updateNoteBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Invalid note update payload",
        });
      }

      if (parsed.data.title !== undefined) {
        note.title = parsed.data.title;
      }
      if (parsed.data.content !== undefined) {
        note.content = parsed.data.content;
      }

      await note.save();
      const populatedNote = await note.populate<{ user: PopulatedRoomMember }>(
        "user",
        "username"
      );
      const noteDto = toNoteDTO(populatedNote);

      const io = getIO();
      const roomKey = String(note.room);
      io.to(roomKey).emit("note_updated", noteDto);

      const actorName = req.user?.username || "Someone";
      recordRoomActivity(io, roomKey, {
        kind: "info",
        category: "note",
        actorUsername: actorName,
        message: `${actorName} updated note "${noteDto.title}"`,
      });

      return res.status(200).json(noteDto);
    } catch (error) {
      console.error("Error updating note:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.delete(
  "/delete/:id",
  authMiddleware,
  async (req: Request<{ id: string }>, res: Response) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid note ID" });
      }

      const note = await Note.findById(id);
      if (!note) {
        return res.status(404).json({ message: "Note not found" });
      }

      const { error } = await assertRoomMember(note.room, req.userId, { lean: true });
      if (error) {
        return res.status(error.status).json({ message: error.message });
      }

      const roomId = String(note.room);
      const deletedTitle = note.title;
      await note.deleteOne();

      const io = getIO();
      io.to(roomId).emit("note_deleted", String(id));

      const actorName = req.user?.username || "Someone";
      recordRoomActivity(io, roomId, {
        kind: "warning",
        category: "note",
        actorUsername: actorName,
        message: `${actorName} deleted note "${deletedTitle}"`,
      });

      return res.status(204).send();
    } catch (error) {
      console.error("Error deleting note:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
