import type { AxiosResponse } from "axios";
import type {
  CreateTaskResponse,
  EntityId,
  GetTasksResponse,
  UpdateTaskRequest,
  UpdateTaskResponse,
} from "../../../types/contracts";
import api from "../../../utils/api";

export const getTasks = (roomId: EntityId): Promise<AxiosResponse<GetTasksResponse>> =>
  api.get<GetTasksResponse>(`/rooms/${roomId}/tasks`);

export const createTask = (
  roomId: EntityId,
  text: string
): Promise<AxiosResponse<CreateTaskResponse>> =>
  api.post<CreateTaskResponse>(`/rooms/${roomId}/tasks`, { text });

export const updateTask = (
  roomId: EntityId,
  taskId: EntityId,
  data: UpdateTaskRequest
): Promise<AxiosResponse<UpdateTaskResponse>> =>
  api.put<UpdateTaskResponse>(`/rooms/${roomId}/tasks/${taskId}`, data);

export const deleteTask = (
  roomId: EntityId,
  taskId: EntityId
): Promise<AxiosResponse<void>> =>
  api.delete<void>(`/rooms/${roomId}/tasks/${taskId}`);
