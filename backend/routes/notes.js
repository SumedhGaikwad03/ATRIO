// this is used for note CRUD operations

import authMiddleware from '../middleware/auth.js';
import express from 'express';
import mongoose from 'mongoose';
import Note from '../models/note.js';
import assertRoomMember from '../utils/verifyRoomMember.js';
import { getIO } from '../socket.js'; // 🔌 we get socket instance safely from singleton

const router = express.Router();

// room-scoped note listing lives alongside note CRUD here while mounting on /api/rooms/:roomId/notes
export const roomNotesRouter = express.Router();

roomNotesRouter.get('/:roomId/notes', authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { error } = await assertRoomMember(roomId, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    // fetching all notes that belong to this room sorted by newest first
    const notes = await Note.find({ room: roomId })
      .populate("user", "username")
      .sort({ createdAt: -1 });

    res.json(notes); // sending notes to frontend
  } catch (error) {
    console.error("Error fetching notes:", error);
    res.status(500).json({
      message: "Error fetching notes"
    });
  }
});

// add a note inside a verified room
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { title, content, roomId } = req.body;

    if (
      typeof title !== "string" ||
      typeof content !== "string" ||
      !title.trim() ||
      !content.trim()
    ) {
      return res.status(400).json({
        message: "Title and content are required"
      });
    }

    const { error } = await assertRoomMember(roomId, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    const note = await Note.create({
      title: title.trim(),
      content: content.trim(),
      user: req.userId,
      room: roomId
    });

    // 🔌 emit real-time events
    const populatedNote = await note.populate("user", "username");

    const io = getIO();
    io.to(roomId.toString()).emit("note_created", populatedNote);

    res.status(201).json(populatedNote);
  } catch (error) {
    console.error("Error adding note:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
});

router.put('/update/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid note ID"
      });
    }

    const note = await Note.findById(id);
    if (!note) {
      return res.status(404).json({
        message: "Note not found"
      });
    }

    // 🔐 Check room membership instead of creator ownership
    const { error } = await assertRoomMember(note.room, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    // validate updated title/content so edits cannot save empty strings or invalid types
    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
          message: "Title cannot be empty"
        });
      }
      note.title = title.trim();
    }

    if (content !== undefined) {
      if (typeof content !== "string" || !content.trim()) {
        return res.status(400).json({
          message: "Content cannot be empty"
        });
      }
      note.content = content.trim();
    }

    await note.save();
    const populatedNote = await note.populate("user", "username");

    const io = getIO();
    io.to(note.room.toString()).emit("note_updated", populatedNote);

    res.status(200).json(populatedNote);
  } catch (error) {
    console.error("Error updating note:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
});

router.delete('/delete/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid note ID"
      });
    }

    const note = await Note.findById(id);
    if (!note) {
      return res.status(404).json({
        message: "Note not found"
      });
    }

    // 🔐 Check room membership instead of creator ownership
    const { error } = await assertRoomMember(note.room, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    const roomId = note.room;
    await note.deleteOne();

    const io = getIO();
    io.to(roomId.toString()).emit("note_deleted", id); // notify peers the note was removed

    res.status(204).send();
  } catch (error) {
    console.error("Error deleting note:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
});

export default router;
