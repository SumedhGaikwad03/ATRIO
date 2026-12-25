import type { UserDocument } from "../models/user.js";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      user?: UserDocument;
    }
  }
}

export {};
