import { AxiosHeaders, type AxiosResponse } from "axios";
import api from "../../../utils/api";
import {
  getNotes,
  createNote,
  updateNote,
  deleteNote,
} from "./noteService";

jest.mock("../../../utils/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockedApi = jest.mocked(api);
const buildAxiosResponse = <T,>(data: T): AxiosResponse<T> => ({
  data,
  status: 200,
  statusText: "OK",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

describe("features/notes/services/noteService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("getNotes sends GET request to /rooms/:roomId/notes", async () => {
    const roomId = "room-123";
    const mockResponse = buildAxiosResponse([{ _id: "note-1", title: "Note 1" }]);
    mockedApi.get.mockResolvedValueOnce(mockResponse);

    const result = await getNotes(roomId);

    expect(mockedApi.get).toHaveBeenCalledTimes(1);
    expect(mockedApi.get).toHaveBeenCalledWith(`/rooms/${roomId}/notes`);
    expect(result).toBe(mockResponse);
  });

  test("createNote sends POST request to /notes/add with note data", async () => {
    const noteData = {
      title: "New Note",
      content: "Note content here",
      roomId: "room-123",
    };
    const mockResponse = buildAxiosResponse({ _id: "note-new", ...noteData });
    mockedApi.post.mockResolvedValueOnce(mockResponse);

    const result = await createNote(noteData);

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    expect(mockedApi.post).toHaveBeenCalledWith("/notes/add", noteData);
    expect(result).toBe(mockResponse);
  });

  test("updateNote sends PUT request to /notes/update/:noteId with update payload", async () => {
    const noteId = "note-123";
    const updatePayload = {
      title: "Updated Title",
      content: "Updated Content",
    };
    const mockResponse = buildAxiosResponse({ _id: noteId, ...updatePayload });
    mockedApi.put.mockResolvedValueOnce(mockResponse);

    const result = await updateNote(noteId, updatePayload);

    expect(mockedApi.put).toHaveBeenCalledTimes(1);
    expect(mockedApi.put).toHaveBeenCalledWith(`/notes/update/${noteId}`, updatePayload);
    expect(result).toBe(mockResponse);
  });

  test("deleteNote sends DELETE request to /notes/delete/:noteId", async () => {
    const noteId = "note-123";
    const mockResponse = buildAxiosResponse({ message: "Note deleted" });
    mockedApi.delete.mockResolvedValueOnce(mockResponse);

    const result = await deleteNote(noteId);

    expect(mockedApi.delete).toHaveBeenCalledTimes(1);
    expect(mockedApi.delete).toHaveBeenCalledWith(`/notes/delete/${noteId}`);
    expect(result).toBe(mockResponse);
  });
});
