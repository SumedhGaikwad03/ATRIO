import express from "express";
import mongoose from "mongoose";
import Task from "../models/task.js";
import authMiddleware from "../middleware/auth.js";
import assertRoomMember from "../utils/verifyRoomMember.js";
import { getIO } from "../socket.js";

const router = express.Router();

/*
  GET all tasks for a room
*/
router.get("/:roomId/tasks", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;

    const { error } = await assertRoomMember(roomId, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    const tasks = await Task.find({ room: roomId })
      .sort({
        completed: 1,        // false first
        completedAt: 1,      // null first
        createdAt: 1
      })
      .populate("createdBy", "username");

    res.json(tasks);
  } catch (error) {
    console.error("Error fetching tasks:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

/*
  CREATE task
*/
router.post("/:roomId/tasks", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { text } = req.body;

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ message: "Task text required" });
    }

    const { error } = await assertRoomMember(roomId, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    const io = getIO();

    let task = await Task.create({
      room: roomId,
      text: text.trim(),
      createdBy: req.userId
    });

    task = await task.populate("createdBy", "username");
    io.to(roomId.toString()).emit("task_created", task);

    res.status(201).json(task);
  } catch (error) {
    console.error("Error creating task:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

/*
  UPDATE task (toggle complete or edit text)
*/
router.put("/:roomId/tasks/:taskId", authMiddleware, async (req, res) => {
  try {
    const { roomId, taskId } = req.params;
    const { text, completed } = req.body;

    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    // make sure the task belongs to the :roomId in the URL rather than mutating across rooms
    if (String(task.room) !== String(roomId)) {
      return res.status(404).json({ message: "Task not found in this room" });
    }

    const { error } = await assertRoomMember(task.room, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    // reject blank task text edits upfront instead of letting Mongoose throw a 500
    if (text !== undefined) {
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ message: "Task text cannot be empty" });
      }
      task.text = text.trim();
    }

    if (typeof completed === "boolean") {
      task.completed = completed;
      task.completedAt = completed ? new Date() : null;
    }

    await task.save();

    // Re-fetch with populated user so frontend gets username
    const populatedTask = await Task.findById(task._id)
      .populate("createdBy", "username");

    const io = getIO();
    io.to(task.room.toString()).emit("task_updated", populatedTask);

    res.json(populatedTask);
  } catch (error) {
    console.error("Error updating task:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

/*
  DELETE task
*/
router.delete("/:roomId/tasks/:taskId", authMiddleware, async (req, res) => {
  try {
    const { roomId, taskId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    // make sure the URL :roomId matches the task's owning room
    if (String(task.room) !== String(roomId)) {
      return res.status(404).json({ message: "Task not found in this room" });
    }

    const { error } = await assertRoomMember(task.room, req.userId, { lean: true });
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    await task.deleteOne();

    const io = getIO();
    io.to(task.room.toString()).emit("task_deleted", taskId);

    res.status(204).send();
  } catch (error) {
    console.error("Error deleting task:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
