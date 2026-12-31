import type { AxiosResponse } from "axios";
import type {
  AddMemberRequest,
  AddMemberResponse,
  CreateRoomResponse,
  DeleteRoomResponse,
  DemoResetResponse,
  EntityId,
  GetMyRoomsResponse,
  GetRoomResponse,
  InviteLinkAction,
  InviteLinkResponse,
  JoinRoomByInviteResponse,
  LeaveRoomResponse,
  RenameRoomResponse,
} from "../../../types/contracts";
import api from "../../../utils/api";

export const getMyRooms = (): Promise<AxiosResponse<GetMyRoomsResponse>> =>
  api.get<GetMyRoomsResponse>("/rooms/myrooms");

export const getRoom = (roomId: EntityId): Promise<AxiosResponse<GetRoomResponse>> =>
  api.get<GetRoomResponse>(`/rooms/${roomId}`);

export const createRoom = (name: string): Promise<AxiosResponse<CreateRoomResponse>> =>
  api.post<CreateRoomResponse>("/rooms/create", { name });

export const renameRoom = (
  roomId: EntityId,
  name: string
): Promise<AxiosResponse<RenameRoomResponse>> =>
  api.patch<RenameRoomResponse>(`/rooms/${roomId}`, { name });

export const deleteRoom = (
  roomId: EntityId
): Promise<AxiosResponse<DeleteRoomResponse>> =>
  api.delete<DeleteRoomResponse>(`/rooms/${roomId}`);

export const addMember = (
  roomId: EntityId,
  data: AddMemberRequest
): Promise<AxiosResponse<AddMemberResponse>> =>
  api.put<AddMemberResponse>(`/rooms/${roomId}/add-member`, data);

export const manageInviteLink = (
  roomId: EntityId,
  action: InviteLinkAction = "generate"
): Promise<AxiosResponse<InviteLinkResponse>> =>
  api.post<InviteLinkResponse>(`/rooms/${roomId}/invite-link`, { action });

export const joinRoomByInvite = (
  inviteCode: string
): Promise<AxiosResponse<JoinRoomByInviteResponse>> =>
  api.post<JoinRoomByInviteResponse>(
    `/rooms/join/${encodeURIComponent(inviteCode)}`
  );

export const leaveRoom = (roomId: EntityId): Promise<AxiosResponse<LeaveRoomResponse>> =>
  api.delete<LeaveRoomResponse>(`/rooms/${roomId}/leave`);

export const resetDemoRoom = (
  roomId: EntityId
): Promise<AxiosResponse<DemoResetResponse>> =>
  api.post<DemoResetResponse>(`/rooms/${roomId}/demo-reset`);
