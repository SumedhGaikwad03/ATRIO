import express, { type Request, type Response } from "express";
import mongoose from "mongoose";
import { toTaskDTO } from "../mappers/dto.js";
import authMiddleware from "../middleware/auth.js";
import type { PopulatedRoomMember } from "../models/room.js";
import Task from "../models/task.js";
import { getIO } from "../socket.js";
import { createTaskBodySchema, updateTaskBodySchema } from "../types/contracts/index.js";
import assertRoomMember from "../utils/verifyRoomMember.js";

const router = express.Router();

router.get(
  "/:roomId/tasks",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      const { roomId } = req.params;
      const { error } = await assertRoomMember(roomId, req.userId, { lean: true });
      if (error) {
        return res.status(error.status).json({ message: error.message });
      }

      const tasks = await Task.find({ room: roomId })
        .sort({
          completed: 1,
          completedAt: 1,
          createdAt: 1,
        })
        .populate<{ createdBy: PopulatedRoomMember }>("createdBy", "username");

      return res.json(tasks.map(toTaskDTO));
    } catch (error) {
      console.error("Error fetching tasks:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.post(
  "/:roomId/tasks",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { roomId } = req.params;
      const parsed = createTaskBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Task text required",
        });
      }

      const { room, error } = await assertRoomMember(roomId, req.userId, { lean: true });
      if (error) {
        return res.status(error.status).json({ message: error.message });
      }

      const task = await Task.create({
        room: roomId,
        text: parsed.data.text,
        createdBy: req.userId,
        ...(room?.isDemo && room.demoExpiresAt
          ? { isDemo: true, demoExpiresAt: room.demoExpiresAt }
          : {}),
      });

      const populatedTask = await task.populate<{ createdBy: PopulatedRoomMember }>(
        "createdBy",
        "username"
      );
      const taskDto = toTaskDTO(populatedTask);

      const io = getIO();
      io.to(String(roomId)).emit("task_created", taskDto);

      return res.status(201).json(taskDto);
    } catch (error) {
      console.error("Error creating task:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.put(
  "/:roomId/tasks/:taskId",
  authMiddleware,
  async (req: Request<{ roomId: string; taskId: string }>, res: Response) => {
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

      if (String(task.room) !== String(roomId)) {
        return res.status(404).json({ message: "Task not found in this room" });
      }

      const { error } = await assertRoomMember(task.room, req.userId, { lean: true });
      if (error) {
        return res.status(error.status).json({ message: error.message });
      }

      const parsed = updateTaskBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Invalid task update payload",
        });
      }

      if (parsed.data.text !== undefined) {
        task.text = parsed.data.text;
      }

      if (parsed.data.completed !== undefined) {
        task.completed = parsed.data.completed;
        task.completedAt = parsed.data.completed ? new Date() : null;
      }

      await task.save();

      const populatedTask = await Task.findById(task._id).populate<{
        createdBy: PopulatedRoomMember;
      }>("createdBy", "username");

      if (!populatedTask) {
        return res.status(404).json({ message: "Task not found" });
      }

      const taskDto = toTaskDTO(populatedTask);
      const io = getIO();
      io.to(String(task.room)).emit("task_updated", taskDto);

      return res.json(taskDto);
    } catch (error) {
      console.error("Error updating task:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.delete(
  "/:roomId/tasks/:taskId",
  authMiddleware,
  async (req: Request<{ roomId: string; taskId: string }>, res: Response) => {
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

      if (String(task.room) !== String(roomId)) {
        return res.status(404).json({ message: "Task not found in this room" });
      }

      const { error } = await assertRoomMember(task.room, req.userId, { lean: true });
      if (error) {
        return res.status(error.status).json({ message: error.message });
      }

      await task.deleteOne();

      const io = getIO();
      io.to(String(task.room)).emit("task_deleted", String(taskId));

      return res.status(204).send();
    } catch (error) {
      console.error("Error deleting task:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
