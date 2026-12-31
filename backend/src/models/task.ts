import mongoose, {
  type HydratedDocument,
  type Model,
  Schema,
  type Types,
} from "mongoose";
import type { PopulatedRoomMember } from "./room.js";

export interface ITask {
  room: Types.ObjectId;
  text: string;
  completed: boolean;
  createdBy: Types.ObjectId;
  assignee?: Types.ObjectId | null;
  completedAt: Date | null;
  isDemo?: boolean;
  demoExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPopulatedTask extends Omit<ITask, "createdBy" | "assignee"> {
  _id: Types.ObjectId;
  createdBy: PopulatedRoomMember;
  assignee?: PopulatedRoomMember | null;
}

export type TaskDocument = HydratedDocument<ITask>;
export type TaskModel = Model<ITask>;

const TaskSchema = new Schema<ITask>(
  {
    room: {
      type: Schema.Types.ObjectId,
      ref: "Room",
      required: true,
      index: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignee: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    demoExpiresAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

TaskSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });

const Task: TaskModel =
  (mongoose.models.Task as TaskModel | undefined) ??
  mongoose.model<ITask>("Task", TaskSchema);

export default Task;
