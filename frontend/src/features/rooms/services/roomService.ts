import type { AxiosResponse } from "axios";
import type {
  AddMemberRequest,
  AddMemberResponse,
  CreateRoomResponse,
  DemoResetResponse,
  EntityId,
  GetMyRoomsResponse,
  GetRoomResponse,
  LeaveRoomResponse,
} from "../../../types/contracts";
import api from "../../../utils/api";

export const getMyRooms = (): Promise<AxiosResponse<GetMyRoomsResponse>> =>
  api.get<GetMyRoomsResponse>("/rooms/myrooms");

export const getRoom = (roomId: EntityId): Promise<AxiosResponse<GetRoomResponse>> =>
  api.get<GetRoomResponse>(`/rooms/${roomId}`);

export const createRoom = (name: string): Promise<AxiosResponse<CreateRoomResponse>> =>
  api.post<CreateRoomResponse>("/rooms/create", { name });

export const addMember = (
  roomId: EntityId,
  data: AddMemberRequest
): Promise<AxiosResponse<AddMemberResponse>> =>
  api.put<AddMemberResponse>(`/rooms/${roomId}/add-member`, data);

export const leaveRoom = (roomId: EntityId): Promise<AxiosResponse<LeaveRoomResponse>> =>
  api.delete<LeaveRoomResponse>(`/rooms/${roomId}/leave`);

export const resetDemoRoom = (
  roomId: EntityId
): Promise<AxiosResponse<DemoResetResponse>> =>
  api.post<DemoResetResponse>(`/rooms/${roomId}/demo-reset`);
