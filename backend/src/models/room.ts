import mongoose, {
  type HydratedDocument,
  type Model,
  Schema,
  type Types,
} from "mongoose";

export interface IRoom {
  name: string;
  createdBy: Types.ObjectId;
  members: Types.ObjectId[];
  inviteCode?: string;
  isDemo?: boolean;
  demoExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PopulatedRoomMember {
  _id: Types.ObjectId;
  username: string;
}

export interface IPopulatedRoom extends Omit<IRoom, "members"> {
  _id: Types.ObjectId;
  members: PopulatedRoomMember[];
}

export type RoomDocument = HydratedDocument<IRoom>;
export type RoomModel = Model<IRoom>;

const RoomSchema = new Schema<IRoom>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    members: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    inviteCode: {
      type: String,
      trim: true,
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

RoomSchema.index({ members: 1 });
RoomSchema.index({ createdBy: 1 });
RoomSchema.index({ inviteCode: 1 }, { unique: true, sparse: true });
RoomSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });

// Cascade delete dependent notes and tasks when a room is explicitly deleted (or a demo expires/empties).
RoomSchema.pre("findOneAndDelete", async function () {
  const room = await this.model.findOne(this.getFilter()).select("_id").lean<{ _id: Types.ObjectId }>();

  if (room) {
    await mongoose.model("Note").deleteMany({ room: room._id });
    await mongoose.model("Task").deleteMany({ room: room._id });
  }
});

const Room: RoomModel =
  (mongoose.models.Room as RoomModel | undefined) ??
  mongoose.model<IRoom>("Room", RoomSchema);

export default Room;
