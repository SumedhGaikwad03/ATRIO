import crypto from "node:crypto";
import express, { type Request, type Response } from "express";
import { toPopulatedRoomDTO, toRoomDTO } from "../mappers/dto.js";
import authMiddleware from "../middleware/auth.js";
import Room from "../models/room.js";
import User from "../models/user.js";
import {
  clearRoomActivity,
  recordRoomActivity,
} from "../realtime/activityStore.js";
import { cancelDemoSimulation } from "../realtime/demoSimulator.js";
import { getOnlineUsers } from "../realtime/presenceStore.js";
import { resetDemoRoomContent } from "../services/demoSeed.js";
import { getIO } from "../socket.js";
import {
  type AddMemberResponse,
  type DeleteRoomResponse,
  type DemoResetResponse,
  type InviteLinkResponse,
  type JoinRoomByInviteResponse,
  addMemberBodySchema,
  createRoomBodySchema,
  inviteCodeSchema,
  inviteLinkBodySchema,
  renameRoomBodySchema,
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

router.post(
  "/join/:inviteCode",
  authMiddleware,
  async (req: Request<{ inviteCode: string }>, res: Response) => {
    try {
      if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (req.user?.isDemo) {
        return res.status(403).json({
          message: "Live demo accounts cannot join external rooms. Please sign in with a regular account.",
        });
      }

      const parsedCode = inviteCodeSchema.safeParse(req.params.inviteCode ?? "");
      if (!parsedCode.success) {
        return res.status(400).json({
          message: parsedCode.error.issues[0]?.message || "Invalid invite link",
        });
      }

      const room = await Room.findOne({
        inviteCode: parsedCode.data,
        isDemo: { $ne: true },
      }).populate("members", "username");

      if (!room) {
        return res.status(404).json({
          message: "Invite link is invalid or has been revoked",
        });
      }

      const userIdStr = String(req.userId);
      const alreadyMember = room.members.some(
        (member) => String((member as { _id?: unknown })._id ?? member) === userIdStr
      );

      if (!alreadyMember) {
        const updatedRoom = await Room.findByIdAndUpdate(
          room._id,
          { $addToSet: { members: req.userId } },
          { new: true }
        ).populate("members", "username");

        if (!updatedRoom) {
          return res.status(404).json({ message: "Room not found" });
        }

        const io = getIO();
        const roomKey = String(updatedRoom._id);
        const actorName = req.user?.username || "A collaborator";

        io.to(roomKey).emit("member_added", {
          userId: userIdStr,
          username: actorName,
        });

        recordRoomActivity(io, roomKey, {
          kind: "success",
          category: "member",
          actorUsername: actorName,
          message: `${actorName} joined via invite link`,
        });

        const payload: JoinRoomByInviteResponse = {
          message: "Joined room successfully",
          room: toPopulatedRoomDTO(updatedRoom as never),
          alreadyMember: false,
        };
        return res.status(200).json(payload);
      }

      const payload: JoinRoomByInviteResponse = {
        message: "Already a member of this room",
        room: toPopulatedRoomDTO(room as never),
        alreadyMember: true,
      };
      return res.status(200).json(payload);
    } catch (error) {
      console.error("Error joining room by invite:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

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
      const actorName = req.user?.username || "A member";

      io.to(roomKey).emit("member_added", {
        userId: targetUserId,
        username: user.username,
      });

      recordRoomActivity(io, roomKey, {
        kind: "success",
        category: "member",
        actorUsername: actorName,
        message: `${actorName} added ${user.username} to the room`,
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

router.post(
  "/:roomId/invite-link",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      const { roomId } = req.params;
      const { room, error } = await assertRoomMember(roomId, req.userId);
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      if (room.isDemo) {
        return res.status(403).json({
          message: "Invite links are disabled in sandbox demo rooms",
        });
      }

      const parsed = inviteLinkBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Invalid invite link action",
        });
      }

      const io = getIO();
      const roomKey = String(room._id);
      const actorName = req.user?.username || "A member";

      if (parsed.data.action === "revoke") {
        await Room.updateOne({ _id: room._id }, { $unset: { inviteCode: 1 } });
        recordRoomActivity(io, roomKey, {
          kind: "warning",
          category: "member",
          actorUsername: actorName,
          message: `${actorName} revoked the room invite link`,
        });
        const responsePayload: InviteLinkResponse = { inviteCode: null };
        return res.status(200).json(responsePayload);
      }

      const inviteCode = crypto.randomBytes(9).toString("base64url");
      room.inviteCode = inviteCode;
      await room.save();

      recordRoomActivity(io, roomKey, {
        kind: "info",
        category: "member",
        actorUsername: actorName,
        message: `${actorName} created a shareable invite link`,
      });

      const responsePayload: InviteLinkResponse = { inviteCode };
      return res.status(200).json(responsePayload);
    } catch (error) {
      console.error("Error managing invite link:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.patch(
  "/:roomId",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { roomId } = req.params;
      const parsed = renameRoomBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Room name cannot be empty",
        });
      }

      const { room, error } = await assertRoomMember(roomId, req.userId);
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      if (String(room.createdBy) !== String(req.userId)) {
        return res.status(403).json({
          message: "Only the room owner can rename this room",
        });
      }

      room.name = parsed.data.name;
      await room.save();

      const io = getIO();
      const roomKey = String(room._id);
      const actorName = req.user?.username || "Owner";

      io.to(roomKey).emit("room_updated", {
        roomId: roomKey,
        name: room.name,
        updatedAt: room.updatedAt.toISOString(),
      });

      recordRoomActivity(io, roomKey, {
        kind: "info",
        category: "room",
        actorUsername: actorName,
        message: `${actorName} renamed the room to "${room.name}"`,
      });

      return res.status(200).json(toRoomDTO(room));
    } catch (error) {
      console.error("Error renaming room:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.delete(
  "/:roomId",
  authMiddleware,
  async (req: Request<{ roomId: string }>, res: Response) => {
    try {
      if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { roomId } = req.params;
      const { room, error } = await assertRoomMember(roomId, req.userId);
      if (error || !room) {
        return res
          .status(error?.status ?? 500)
          .json({ message: error?.message ?? "Internal server error" });
      }

      if (String(room.createdBy) !== String(req.userId)) {
        return res.status(403).json({
          message: "Only the room owner can delete this room",
        });
      }

      const roomKey = String(room._id);
      const roomName = room.name;

      cancelDemoSimulation(roomKey);
      clearRoomActivity(roomKey);

      await Room.findByIdAndDelete(roomId);

      const io = getIO();
      io.to(roomKey).emit("room_deleted", {
        roomId: roomKey,
        message: `"${roomName}" was deleted by its owner.`,
      });

      const payload: DeleteRoomResponse = {
        message: "Room deleted successfully",
        roomId: roomKey,
      };
      return res.status(200).json(payload);
    } catch (error) {
      console.error("Error deleting room:", error);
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
      const roomKey = String(roomId);
      room.members = room.members.filter((member) => String(member) !== userIdStr);

      const io = getIO();
      const actorName = req.user?.username || "A member";
      io.to(roomKey).emit("memberLeft", { roomId: roomKey, userId: userIdStr });

      if (room.isDemo && room.members.length === 0) {
        cancelDemoSimulation(roomKey);
        clearRoomActivity(roomKey);
        await Room.findByIdAndDelete(roomId);
        return res.json({ message: "Room deleted (last member left)" });
      }

      if (String(room.createdBy) === userIdStr && room.members.length > 0) {
        room.createdBy = room.members[0];
      }

      recordRoomActivity(io, roomKey, {
        kind: "warning",
        category: "member",
        actorUsername: actorName,
        message: `${actorName} left the room`,
      });

      await room.save();
      return res.json({
        message:
          room.members.length === 0
            ? "Left room successfully (room preserved)"
            : "Left room successfully",
      });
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
      clearRoomActivity(roomKey);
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

      recordRoomActivity(io, roomKey, {
        kind: "info",
        category: "room",
        actorUsername: req.user?.username || "Sandbox",
        message: "Demo workspace reset to starter notes and tasks",
      });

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
