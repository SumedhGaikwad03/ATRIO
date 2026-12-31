import type {
  EntityId,
  ISODateString,
  NoteDTO,
  PopulatedRoomDTO,
  RoomDTO,
  TaskDTO,
  UserSummaryDTO,
} from "./domain.js";

export interface ApiErrorResponse {
  message: string;
}

export interface HealthResponse {
  status: "ok";
}

export interface JwtTokenPayload {
  userId: EntityId;
  iat?: number;
  exp?: number;
}

export interface SignupRequest {
  username: string;
  email: string;
  password: string;
}

export interface SignupResponse {
  message: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  username: string;
  userId: EntityId;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  message: string;
  token: string;
}

export interface DemoPeerSession {
  token: string;
  username: string;
  userId: EntityId;
}

export interface DemoSessionResponse {
  token: string;
  username: string;
  userId: EntityId;
  isDemo: true;
  demoRoomId: EntityId;
  demoExpiresAt: ISODateString;
  peerSession: DemoPeerSession;
}

export interface DemoResetResponse {
  message: string;
  roomId: EntityId;
}

export interface CreateRoomRequest {
  name: string;
}

export type CreateRoomResponse = RoomDTO;
export type GetMyRoomsResponse = RoomDTO[];
export type GetRoomResponse = PopulatedRoomDTO;

export interface AddMemberRequest {
  userEmail: string;
}

export interface AddMemberResponse {
  message: string;
  member: UserSummaryDTO;
}

export interface LeaveRoomResponse {
  message: string;
}

export interface RenameRoomRequest {
  name: string;
}

export type RenameRoomResponse = RoomDTO;

export interface DeleteRoomResponse {
  message: string;
  roomId: EntityId;
}

export type InviteLinkAction = "generate" | "revoke";

export interface InviteLinkRequest {
  action?: InviteLinkAction;
}

export interface InviteLinkResponse {
  inviteCode: string | null;
}

export interface JoinRoomByInviteResponse {
  message: string;
  room: PopulatedRoomDTO;
  alreadyMember: boolean;
}

export interface CreateNoteRequest {
  title: string;
  content: string;
  roomId: EntityId;
}

export interface UpdateNoteRequest {
  title?: string;
  content?: string;
}

export type GetNotesResponse = NoteDTO[];
export type CreateNoteResponse = NoteDTO;
export type UpdateNoteResponse = NoteDTO;

export interface CreateTaskRequest {
  text: string;
  assigneeId?: EntityId | null;
}

export interface UpdateTaskRequest {
  text?: string;
  completed?: boolean;
  assigneeId?: EntityId | null;
}

export type GetTasksResponse = TaskDTO[];
export type CreateTaskResponse = TaskDTO;
export type UpdateTaskResponse = TaskDTO;
