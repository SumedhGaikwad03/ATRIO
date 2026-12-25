import express from 'express';
import Room from '../models/room.js';
import Note from '../models/note.js';
import authMiddleware from '../middleware/auth.js';
import User from '../models/User_Model.js';
import assertRoomMember from '../utils/verifyRoomMember.js';
import { getIO } from "../socket.js";

const router = express.Router();

// we are now creating a room
router.post('/create', authMiddleware, async (req, res) => {
  try {
    const { name } = req.body;

    // checking if room name is a valid non-empty string
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Room name cannot be empty"
      });
    }

    const room = new Room({
      name: name.trim(),
      createdBy: req.userId, // we are getting user id from token and then we are using that user id to create a room for that user only
      members: [req.userId] // when a room is created the creator is also a member of that room so we are adding that user id to members array
    });

    await room.save(); // saving room to mongodb

    res.status(201).json(room); // sending created room back to frontend
  } catch (error) {
    console.error("Error creating room:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
});

// we are now fetching all rooms that the logged in user is a member of
router.get('/myrooms', authMiddleware, async (req, res) => {
  try {
    const rooms = await Room.find({
      members: req.userId // we are finding rooms where members array contains user id that we are getting from token and then we are sending those rooms to frontend
    });

    res.status(200).json(rooms); // sending all rooms to frontend
  } catch (error) {
    console.error("Error fetching rooms:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
});

// we are now fetching all notes that belong to a specific room
router.get('/:roomId/notes', authMiddleware, async (req, res) => {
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

// GET SINGLE ROOM DETAILS
router.get("/:roomId", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { room, error } = await assertRoomMember(roomId, req.userId, {
      populate: { path: "members", select: "username" },
    });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    res.status(200).json(room);
  } catch (error) {
    console.error("Error fetching room:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
});

// ADD MEMBER TO ROOM
router.put("/:roomId/add-member", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { userEmail } = req.body;

    // make sure email is a clean string so invalid types or query objects get rejected early
    if (typeof userEmail !== "string" || !userEmail.trim()) {
      return res.status(400).json({ message: "Valid user email is required" });
    }

    const { room, error } = await assertRoomMember(roomId, req.userId);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    const normalizedEmail = userEmail.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // compare string ids so ObjectId vs string mismatches never let duplicates slip through
    const isAlreadyMember = room.members.some(
      (memberId) => memberId.toString() === user._id.toString()
    );
    if (isAlreadyMember) {
      return res.status(400).json({ message: "User already in room" });
    }

    await Room.findByIdAndUpdate(
      roomId,
      { $addToSet: { members: user._id } },
      { new: true }
    );

    const io = getIO();
    const roomKey = roomId.toString();
    const addedMember = { _id: user._id, username: user.username };

    io.to(roomKey).emit("member_added", {
      userId: user._id,
      username: user.username
    });

    // return the added member object so the inviting client can update state without refetching the room
    res.json({
      message: "Member added successfully",
      member: addedMember,
    });
  } catch (error) {
    console.error("Error adding member:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// remove member from room
router.delete("/:roomId/leave", authMiddleware, async (req, res) => {
  const { roomId } = req.params;
  const userId = req.userId;

  try {
    const { room, error } = await assertRoomMember(roomId, userId);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    room.members = room.members.filter(
      (member) => member.toString() !== userId.toString()
    );

    const io = getIO();
    io.to(roomId).emit("memberLeft", { roomId, userId });

    // if no members left -> delete room (triggers cascade delete hook for notes and tasks)
    if (room.members.length === 0) {
      await Room.findByIdAndDelete(roomId);
      return res.json({ message: "Room deleted (last member left)" });
    }

    await room.save();

    res.json({ message: "Left room successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
