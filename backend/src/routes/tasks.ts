import express, { type Request, type Response } from "express";
import mongoose from "mongoose";
import { toTaskDTO } from "../mappers/dto.js";
import authMiddleware from "../middleware/auth.js";
import type { PopulatedRoomMember } from "../models/room.js";
import Task from "../models/task.js";
import { recordRoomActivity } from "../realtime/activityStore.js";
import { getIO } from "../socket.js";
import { createTaskBodySchema, updateTaskBodySchema } from "../types/contracts/index.js";
import assertRoomMember from "../utils/verifyRoomMember.js";

const router = express.Router();

const TASK_POPULATE_FIELDS = [
  { path: "createdBy", select: "username" },
  { path: "assignee", select: "username" },
];

type PopulatedTaskFields = {
  createdBy: PopulatedRoomMember;
  assignee?: PopulatedRoomMember | null;
};

function isRoomMemberId(
  members: unknown[] | undefined,
  candidateId: string
): boolean {
  if (!Array.isArray(members)) return false;
  return members.some((member) => {
    const memberId =
      member && typeof member === "object" && "_id" in member && member._id
        ? member._id
        : member;
    return String(memberId) === String(candidateId);
  });
}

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
        .populate<PopulatedTaskFields>(TASK_POPULATE_FIELDS);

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
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      if (
        parsed.data.assigneeId &&
        !isRoomMemberId(room.members as unknown[], parsed.data.assigneeId)
      ) {
        return res.status(400).json({
          message: "Assignee must be a member of this room",
        });
      }

      const task = await Task.create({
        room: roomId,
        text: parsed.data.text,
        createdBy: req.userId,
        assignee: parsed.data.assigneeId ?? null,
        ...(room.isDemo && room.demoExpiresAt
          ? { isDemo: true, demoExpiresAt: room.demoExpiresAt }
          : {}),
      });

      const populatedTask = await task.populate<PopulatedTaskFields>(
        TASK_POPULATE_FIELDS
      );
      const taskDto = toTaskDTO(populatedTask);

      const io = getIO();
      const roomKey = String(roomId);
      io.to(roomKey).emit("task_created", taskDto);

      const actorName = req.user?.username || populatedTask.createdBy.username || "Someone";
      const assignedSuffix = taskDto.assignee
        ? ` (assigned to ${taskDto.assignee.username})`
        : "";
      recordRoomActivity(io, roomKey, {
        kind: "success",
        category: "task",
        actorUsername: actorName,
        message: `${actorName} added task "${taskDto.text}"${assignedSuffix}`,
      });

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

      const { room, error } = await assertRoomMember(task.room, req.userId, { lean: true });
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      const parsed = updateTaskBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Invalid task update payload",
        });
      }

      if (
        parsed.data.assigneeId &&
        !isRoomMemberId(room.members as unknown[], parsed.data.assigneeId)
      ) {
        return res.status(400).json({
          message: "Assignee must be a member of this room",
        });
      }

      const previousCompleted = task.completed;
      const previousAssigneeId = task.assignee ? String(task.assignee) : null;

      if (parsed.data.text !== undefined) {
        task.text = parsed.data.text;
      }

      if (parsed.data.completed !== undefined) {
        task.completed = parsed.data.completed;
        task.completedAt = parsed.data.completed ? new Date() : null;
      }

      if (parsed.data.assigneeId !== undefined) {
        task.assignee = parsed.data.assigneeId
          ? (parsed.data.assigneeId as unknown as mongoose.Types.ObjectId)
          : null;
      }

      await task.save();

      const populatedTask = await Task.findById(task._id).populate<PopulatedTaskFields>(
        TASK_POPULATE_FIELDS
      );

      if (!populatedTask) {
        return res.status(404).json({ message: "Task not found" });
      }

      const taskDto = toTaskDTO(populatedTask);
      const io = getIO();
      const roomKey = String(task.room);
      io.to(roomKey).emit("task_updated", taskDto);

      const actorName = req.user?.username || "Someone";
      if (
        parsed.data.completed !== undefined &&
        parsed.data.completed !== previousCompleted
      ) {
        recordRoomActivity(io, roomKey, {
          kind: parsed.data.completed ? "success" : "info",
          category: "task",
          actorUsername: actorName,
          message: `${actorName} ${parsed.data.completed ? "completed" : "reopened"} task "${taskDto.text}"`,
        });
      } else if (
        parsed.data.assigneeId !== undefined &&
        String(parsed.data.assigneeId ?? "") !== String(previousAssigneeId ?? "")
      ) {
        recordRoomActivity(io, roomKey, {
          kind: "info",
          category: "task",
          actorUsername: actorName,
          message: taskDto.assignee
            ? `${actorName} assigned "${taskDto.text}" to ${taskDto.assignee.username}`
            : `${actorName} cleared assignee on "${taskDto.text}"`,
        });
      } else if (parsed.data.text !== undefined) {
        recordRoomActivity(io, roomKey, {
          kind: "info",
          category: "task",
          actorUsername: actorName,
          message: `${actorName} updated task "${taskDto.text}"`,
        });
      }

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

      const deletedText = task.text;
      await task.deleteOne();

      const io = getIO();
      const roomKey = String(task.room);
      io.to(roomKey).emit("task_deleted", String(taskId));

      const actorName = req.user?.username || "Someone";
      recordRoomActivity(io, roomKey, {
        kind: "warning",
        category: "task",
        actorUsername: actorName,
        message: `${actorName} deleted task "${deletedText}"`,
      });

      return res.status(204).send();
    } catch (error) {
      console.error("Error deleting task:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
