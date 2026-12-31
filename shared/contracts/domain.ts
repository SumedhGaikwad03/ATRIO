export type EntityId = string;
export type ISODateString = string;

export interface UserSummaryDTO {
  _id: EntityId;
  username: string;
}

export interface UserDTO {
  _id: EntityId;
  username: string;
  email: string;
  passwordChangedAt?: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface RoomDTO {
  _id: EntityId;
  name: string;
  createdBy: EntityId;
  members: EntityId[];
  inviteCode?: string | null;
  isDemo?: boolean;
  demoExpiresAt?: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface PopulatedRoomDTO {
  _id: EntityId;
  name: string;
  createdBy: EntityId;
  members: UserSummaryDTO[];
  inviteCode?: string | null;
  isDemo?: boolean;
  demoExpiresAt?: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface NoteDTO {
  _id: EntityId;
  title: string;
  content: string;
  user: UserSummaryDTO;
  room: EntityId;
  createdAt: ISODateString;
}

export interface TaskDTO {
  _id: EntityId;
  room: EntityId;
  text: string;
  completed: boolean;
  createdBy: UserSummaryDTO;
  assignee?: UserSummaryDTO | null;
  completedAt: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface ClientNoteUser {
  _id: EntityId | null;
  username: string | null;
}

export interface ClientNote {
  _id: EntityId;
  title: string;
  content: string;
  room?: EntityId;
  user?: ClientNoteUser;
  createdAt?: ISODateString;
  isOptimistic?: boolean;
}

export interface ClientTask {
  _id: EntityId;
  room?: EntityId;
  text: string;
  completed: boolean;
  createdBy?: ClientNoteUser;
  assignee?: ClientNoteUser | null;
  completedAt?: ISODateString | null;
  createdAt?: ISODateString;
  updatedAt?: ISODateString;
  isOptimistic?: boolean;
}
