import type { AxiosResponse } from "axios";
import type {
  CreateNoteRequest,
  CreateNoteResponse,
  EntityId,
  GetNotesResponse,
  UpdateNoteRequest,
  UpdateNoteResponse,
} from "../../../types/contracts";
import api from "../../../utils/api";

export const getNotes = (roomId: EntityId): Promise<AxiosResponse<GetNotesResponse>> =>
  api.get<GetNotesResponse>(`/rooms/${roomId}/notes`);

export const createNote = (
  data: CreateNoteRequest
): Promise<AxiosResponse<CreateNoteResponse>> =>
  api.post<CreateNoteResponse>("/notes/add", data);

export const updateNote = (
  noteId: EntityId,
  data: UpdateNoteRequest
): Promise<AxiosResponse<UpdateNoteResponse>> =>
  api.put<UpdateNoteResponse>(`/notes/update/${noteId}`, data);

export const deleteNote = (noteId: EntityId): Promise<AxiosResponse<void>> =>
  api.delete<void>(`/notes/delete/${noteId}`);
