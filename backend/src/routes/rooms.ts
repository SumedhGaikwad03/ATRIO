import express, { type Request, type Response } from "express";
import { toPopulatedRoomDTO, toRoomDTO } from "../mappers/dto.js";
import authMiddleware from "../middleware/auth.js";
import Room from "../models/room.js";
import User from "../models/user.js";
import { cancelDemoSimulation } from "../realtime/demoSimulator.js";
import { getOnlineUsers } from "../realtime/presenceStore.js";
import { resetDemoRoomContent } from "../services/demoSeed.js";
import { getIO } from "../socket.js";
import {
  type AddMemberResponse,
  type DemoResetResponse,
  addMemberBodySchema,
  createRoomBodySchema,
} from "../types/contracts/index.js";
import assertRoomMember from "../utils/verifyRoomMember.js";

const router = express.Router();

router.post("/create", authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const parsed = createRoomBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message || "Room name cannot be empty",
      });
    }

    const room = new Room({
      name: parsed.data.name,
      createdBy: req.userId,
      members: [req.userId],
    });

    await room.save();

    return res.status(201).json(toRoomDTO(room));
  } catch (error) {
    console.error("Error creating room:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/myrooms", authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const rooms = await Room.find({ members: req.userId });
    return res.status(200).json(rooms.map(toRoomDTO));
  } catch (error) {
    console.error("Error fetching rooms:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.get(
  "/:roomId",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      const { roomId } = req.params;
      const { room, error } = await assertRoomMember(roomId, req.userId, {
        populate: { path: "members", select: "username" },
      });

      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      return res.status(200).json(toPopulatedRoomDTO(room));
    } catch (error) {
      console.error("Error fetching room:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.put(
  "/:roomId/add-member",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      const { roomId } = req.params;

      const parsed = addMemberBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Valid user email is required",
        });
      }

      const { room, error } = await assertRoomMember(roomId, req.userId);
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      const user = await User.findOne({ email: parsed.data.userEmail });
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const targetUserId = String(user._id);
      const isAlreadyMember = room.members.some(
        (memberId) => String(memberId) === targetUserId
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
      const roomKey = String(roomId);
      const addedMember = { _id: targetUserId, username: user.username };

      io.to(roomKey).emit("member_added", {
        userId: targetUserId,
        username: user.username,
      });

      const responsePayload: AddMemberResponse = {
        message: "Member added successfully",
        member: addedMember,
      };
      return res.json(responsePayload);
    } catch (error) {
      console.error("Error adding member:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.delete(
  "/:roomId/leave",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    const { roomId } = req.params;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    try {
      const { room, error } = await assertRoomMember(roomId, userId);
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      const userIdStr = String(userId);
      room.members = room.members.filter((member) => String(member) !== userIdStr);

      const io = getIO();
      io.to(String(roomId)).emit("memberLeft", { roomId: String(roomId), userId: userIdStr });

      if (room.members.length === 0) {
        await Room.findByIdAndDelete(roomId);
        return res.json({ message: "Room deleted (last member left)" });
      }

      await room.save();
      return res.json({ message: "Left room successfully" });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

router.post(
  "/:roomId/demo-reset",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    const { roomId } = req.params;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    try {
      const { room, error } = await assertRoomMember(roomId, userId);
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      if (!room.isDemo) {
        return res
          .status(403)
          .json({ message: "Reset is only allowed in sandbox demo rooms" });
      }

      const memberIds = room.members.map((m) => String(m));
      const primaryId = String(room.createdBy);
      const peerId =
        memberIds.find((id) => id !== primaryId) ?? primaryId;

      const result = await resetDemoRoomContent(
        room._id,
        primaryId,
        peerId,
        room.demoExpiresAt
      );

      const io = getIO();
      const roomKey = String(room._id);
      cancelDemoSimulation(roomKey);
      io.to(roomKey).emit("online_users_update", getOnlineUsers(roomKey));
      for (const noteId of result.deletedNoteIds) {
        io.to(roomKey).emit("note_deleted", noteId);
      }
      for (const taskId of result.deletedTaskIds) {
        io.to(roomKey).emit("task_deleted", taskId);
      }
      for (const note of result.notes) {
        io.to(roomKey).emit("note_created", note);
      }
      for (const task of result.tasks) {
        io.to(roomKey).emit("task_created", task);
      }

      const payload: DemoResetResponse = {
        message: "Demo workspace reset",
        roomId: roomKey,
      };
      return res.json(payload);
    } catch (error) {
      console.error("Error resetting demo room:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
