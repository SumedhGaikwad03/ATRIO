import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";
import bcrypt from "bcryptjs";

export interface IUser {
  username: string;
  email: string;
  password: string;
  passwordChangedAt?: Date;
  isDemo?: boolean;
  demoExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;
export type UserModel = Model<IUser>;

const UserSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
    },
    passwordChangedAt: {
      type: Date,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    demoExpiresAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

UserSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });

UserSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);

  if (!this.isNew) {
    // Subtract 1s so a token issued alongside a password reset never precedes passwordChangedAt.
    this.passwordChangedAt = new Date(Date.now() - 1000);
  }
});

const User: UserModel =
  (mongoose.models.User as UserModel | undefined) ??
  mongoose.model<IUser>("User", UserSchema);

export default User;
