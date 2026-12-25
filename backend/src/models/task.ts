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
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPopulatedTask extends Omit<ITask, "createdBy"> {
  _id: Types.ObjectId;
  createdBy: PopulatedRoomMember;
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
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const Task: TaskModel =
  (mongoose.models.Task as TaskModel | undefined) ??
  mongoose.model<ITask>("Task", TaskSchema);

export default Task;
