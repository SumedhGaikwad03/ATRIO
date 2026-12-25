// this is used for note CRUD operations

import authMiddleware from '../middleware/auth.js';
import express from 'express';
import mongoose from 'mongoose';
import Note from '../models/note.js';
import Room from '../models/room.js';
import { getIO } from '../socket.js'; // 🔌 we get socket instance safely from singleton // 

const router = express.Router(); // it is there to create a new router object that can be used to define routes for the notes resource.
// also modulate the routes code and use this router object to handle all the routes related to notes. 
// and then we can export this router object and use it in the main server.js file to register the routes.


// this is made to add a note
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

    // reject missing or invalid roomIds cleanly before hitting Mongoose
    if (!roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
      return res.status(400).json({
        message: "Invalid room ID"
      });
    }

    // we verfy if user has acess to add notes to this room 
    const room = await Room.findOne({
      _id: roomId,
      members: req.userId
    });

    if (!room) {

      return res.status(403).json({
        message: "You do not have access to this room"
      });

    }

    const note = await Note.create({
      title: title.trim(),
      content: content.trim(),
      user: req.userId,
      room: roomId
    }); // we are getting user id from token and then we are using 
       // that user id to create a note for that user only

    // 🔌 emit real-time events
    const populatedNote = await note.populate("user", "username");

    const io = getIO();
    io.to(roomId.toString()).emit("note_created", populatedNote);

    res.status(201).json(populatedNote);

    console.log("note added");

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
   // const roomId = req.body.roomId;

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

    // 🔐 Check room membership instead of ownership
    const room = await Room.findOne({
      _id: note.room,
      members: req.userId
    });

    if (!room) {
      return res.status(403).json({
        message: "You do not have access to this room"
      });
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

    console.log("note updated");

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

    // 🔐 Check room membership instead of ownership
    const room = await Room.findOne({
      _id: note.room,
      members: req.userId
    });

    if (!room) {
      return res.status(403).json({
        message: "You do not have access to this room"
      });
    }

    const roomId = note.room;

    await note.deleteOne();

    console.log("Note deleted");

    const io = getIO();
    io.to(roomId.toString()).emit("note_deleted", id);// used to emit the note has been deleted

    res.status(204).send();

  } catch (error) {

    console.error("Error deleting note:", error);

    res.status(500).json({
      message: "Internal server error"
    });

  }

});

// GET user notes fallback route

router.get("/", authMiddleware, async (req, res) => {

  try {

    const notes = await Note.find({
      user: req.userId
    });

    res.json(notes); // now user can access only his notes not other users notes because 
                     // we are using authmiddleware and in that we are getting user id from token and then we are
                     // using that user id to find notes of that user only

  } catch (error) {

    console.error("Error fetching notes:", error);

    res.status(500).json({
      message: "Internal server error"
    });

  }

});


export default router;
