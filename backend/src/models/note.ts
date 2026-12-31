import mongoose, {
  type HydratedDocument,
  type Model,
  Schema,
  type Types,
} from "mongoose";
import type { PopulatedRoomMember } from "./room.js";

export interface INote {
  title: string;
  content: string;
  createdAt: Date;
  user: Types.ObjectId;
  room: Types.ObjectId;
  isDemo?: boolean;
  demoExpiresAt?: Date;
}

export interface IPopulatedNote extends Omit<INote, "user"> {
  _id: Types.ObjectId;
  user: PopulatedRoomMember;
}

export type NoteDocument = HydratedDocument<INote>;
export type NoteModel = Model<INote>;

const NoteSchema = new Schema<INote>({
  title: {
    type: String,
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  user: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  room: {
    type: Schema.Types.ObjectId,
    ref: "Room",
    required: true,
  },
  isDemo: {
    type: Boolean,
    default: false,
  },
  demoExpiresAt: {
    type: Date,
  },
});

NoteSchema.index({ room: 1, createdAt: -1 });
NoteSchema.index({ user: 1 });
NoteSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });

const Note: NoteModel =
  (mongoose.models.Note as NoteModel | undefined) ??
  mongoose.model<INote>("Note", NoteSchema);

export default Note;
