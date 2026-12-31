import { z } from "zod";

export const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const objectIdSchema = z
  .string()
  .regex(OBJECT_ID_REGEX, "Invalid ObjectId format");

export const signupBodySchema = z
  .object({
    username: z
      .string({
        required_error: "Username, email, and password are required",
        invalid_type_error: "Username, email, and password are required",
      })
      .transform((value) => value.trim().toLowerCase()),
    email: z
      .string({
        required_error: "Username, email, and password are required",
        invalid_type_error: "Username, email, and password are required",
      })
      .transform((value) => value.trim().toLowerCase()),
    password: z.string({
      required_error: "Username, email, and password are required",
      invalid_type_error: "Username, email, and password are required",
    }),
  })
  .superRefine((data, ctx) => {
    if (!data.username || !data.email || !data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Username, email, and password are required",
      });
      return;
    }
    if (!EMAIL_REGEX.test(data.email)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please enter a valid email address",
      });
      return;
    }
    if (data.password.length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password must be at least 6 characters long",
      });
    }
  });

export const loginBodySchema = z.object({
  email: z.string({ required_error: "Email and password are required", invalid_type_error: "Email and password are required" })
    .transform((value) => value.trim().toLowerCase())
    .refine((value) => value.length > 0, "Email and password are required"),
  password: z.string({ required_error: "Email and password are required", invalid_type_error: "Email and password are required" })
    .refine((value) => value.length > 0, "Email and password are required"),
});

export const createRoomBodySchema = z.object({
  name: z.string({ required_error: "Room name cannot be empty", invalid_type_error: "Room name cannot be empty" })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, "Room name cannot be empty"),
});

export const addMemberBodySchema = z.object({
  userEmail: z.string({ required_error: "Valid user email is required", invalid_type_error: "Valid user email is required" })
    .transform((value) => value.trim().toLowerCase())
    .refine((value) => value.length > 0, "Valid user email is required"),
});

export const createNoteBodySchema = z.object({
  title: z.string({ required_error: "Title and content are required", invalid_type_error: "Title and content are required" })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, "Title and content are required"),
  content: z.string({ required_error: "Title and content are required", invalid_type_error: "Title and content are required" })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, "Title and content are required"),
  roomId: z
    .string({
      required_error: "Invalid room ID",
      invalid_type_error: "Invalid room ID",
    })
    .min(1, "Invalid room ID"),
});

export const updateNoteBodySchema = z.object({
  title: z.string({ invalid_type_error: "Title cannot be empty" })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, "Title cannot be empty")
    .optional(),
  content: z.string({ invalid_type_error: "Content cannot be empty" })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, "Content cannot be empty")
    .optional(),
});

export const createTaskBodySchema = z.object({
  text: z.string({ required_error: "Task text required", invalid_type_error: "Task text required" })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, "Task text required")
    .refine((value) => value.length <= 200, "Task text must be 200 characters or fewer"),
});

export const updateTaskBodySchema = z.object({
  text: z.string({ invalid_type_error: "Task text cannot be empty" })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, "Task text cannot be empty")
    .refine((value) => value.length <= 200, "Task text must be 200 characters or fewer")
    .optional(),
  completed: z.boolean().optional(),
});

export const socketNoteEditingSchema = z.object({
  roomId: z.string().min(1),
  noteId: z.string().min(1),
});

export const socketDemoSimulateSchema = z.object({
  roomId: z.string().min(1),
  action: z.enum(["start", "pause", "resume"]).optional(),
});
