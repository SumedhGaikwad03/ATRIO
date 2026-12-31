import { AxiosHeaders, type AxiosResponse } from "axios";
import api from "../../../utils/api";
import {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
} from "./taskService";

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

describe("features/tasks/services/taskService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("getTasks sends GET request to /rooms/:roomId/tasks", async () => {
    const roomId = "room-123";
    const mockResponse = buildAxiosResponse([
      { _id: "task-1", text: "Buy milk", completed: false },
    ]);
    mockedApi.get.mockResolvedValueOnce(mockResponse);

    const result = await getTasks(roomId);

    expect(mockedApi.get).toHaveBeenCalledTimes(1);
    expect(mockedApi.get).toHaveBeenCalledWith(`/rooms/${roomId}/tasks`);
    expect(result).toBe(mockResponse);
  });

  test("createTask sends POST request to /rooms/:roomId/tasks with text payload", async () => {
    const roomId = "room-123";
    const taskText = "Implement auth middleware";
    const mockResponse = buildAxiosResponse({
      _id: "task-new",
      text: taskText,
      completed: false,
    });
    mockedApi.post.mockResolvedValueOnce(mockResponse);

    const result = await createTask(roomId, taskText);

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    expect(mockedApi.post).toHaveBeenCalledWith(`/rooms/${roomId}/tasks`, {
      text: taskText,
    });
    expect(result).toBe(mockResponse);

    mockedApi.post.mockResolvedValueOnce(mockResponse);
    await createTask(roomId, "Assign task", "user-2");
    expect(mockedApi.post).toHaveBeenCalledWith(`/rooms/${roomId}/tasks`, {
      text: "Assign task",
      assigneeId: "user-2",
    });
  });

  test("updateTask sends PUT request to /rooms/:roomId/tasks/:taskId with update payload", async () => {
    const roomId = "room-123";
    const taskId = "task-456";
    const updatePayload = { completed: true };
    const mockResponse = buildAxiosResponse({ _id: taskId, completed: true });
    mockedApi.put.mockResolvedValueOnce(mockResponse);

    const result = await updateTask(roomId, taskId, updatePayload);

    expect(mockedApi.put).toHaveBeenCalledTimes(1);
    expect(mockedApi.put).toHaveBeenCalledWith(
      `/rooms/${roomId}/tasks/${taskId}`,
      updatePayload
    );
    expect(result).toBe(mockResponse);
  });

  test("deleteTask sends DELETE request to /rooms/:roomId/tasks/:taskId", async () => {
    const roomId = "room-123";
    const taskId = "task-456";
    const mockResponse = buildAxiosResponse({ message: "Task deleted" });
    mockedApi.delete.mockResolvedValueOnce(mockResponse);

    const result = await deleteTask(roomId, taskId);

    expect(mockedApi.delete).toHaveBeenCalledTimes(1);
    expect(mockedApi.delete).toHaveBeenCalledWith(`/rooms/${roomId}/tasks/${taskId}`);
    expect(result).toBe(mockResponse);
  });
});
