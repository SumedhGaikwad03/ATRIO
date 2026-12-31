import { AxiosHeaders, type AxiosResponse } from "axios";
import api from "../../../utils/api";
import {
  getMyRooms,
  getRoom,
  createRoom,
  renameRoom,
  deleteRoom,
  addMember,
  manageInviteLink,
  joinRoomByInvite,
  leaveRoom,
  resetDemoRoom,
} from "./roomService";

jest.mock("../../../utils/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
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

describe("features/rooms/services/roomService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("getMyRooms sends GET request to /rooms/myrooms", async () => {
    const mockResponse = buildAxiosResponse([{ _id: "room-1", name: "General" }]);
    mockedApi.get.mockResolvedValueOnce(mockResponse);

    const result = await getMyRooms();

    expect(mockedApi.get).toHaveBeenCalledTimes(1);
    expect(mockedApi.get).toHaveBeenCalledWith("/rooms/myrooms");
    expect(result).toBe(mockResponse);
  });

  test("getRoom sends GET request to /rooms/:roomId", async () => {
    const roomId = "room-123";
    const mockResponse = buildAxiosResponse({ _id: roomId, name: "Sprint Planning" });
    mockedApi.get.mockResolvedValueOnce(mockResponse);

    const result = await getRoom(roomId);

    expect(mockedApi.get).toHaveBeenCalledTimes(1);
    expect(mockedApi.get).toHaveBeenCalledWith(`/rooms/${roomId}`);
    expect(result).toBe(mockResponse);
  });

  test("createRoom sends POST request to /rooms/create with room name", async () => {
    const roomName = "Architecture Discussion";
    const mockResponse = buildAxiosResponse({ _id: "room-456", name: roomName });
    mockedApi.post.mockResolvedValueOnce(mockResponse);

    const result = await createRoom(roomName);

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    expect(mockedApi.post).toHaveBeenCalledWith("/rooms/create", { name: roomName });
    expect(result).toBe(mockResponse);
  });

  test("addMember sends PUT request to /rooms/:roomId/add-member with member data", async () => {
    const roomId = "room-123";
    const memberData = { userEmail: "colleague@example.com" };
    const mockResponse = buildAxiosResponse({ message: "Member added" });
    mockedApi.put.mockResolvedValueOnce(mockResponse);

    const result = await addMember(roomId, memberData);

    expect(mockedApi.put).toHaveBeenCalledTimes(1);
    expect(mockedApi.put).toHaveBeenCalledWith(`/rooms/${roomId}/add-member`, memberData);
    expect(result).toBe(mockResponse);
  });

  test("leaveRoom sends DELETE request to /rooms/:roomId/leave", async () => {
    const roomId = "room-123";
    const mockResponse = buildAxiosResponse({ message: "Left room successfully" });
    mockedApi.delete.mockResolvedValueOnce(mockResponse);

    const result = await leaveRoom(roomId);

    expect(mockedApi.delete).toHaveBeenCalledTimes(1);
    expect(mockedApi.delete).toHaveBeenCalledWith(`/rooms/${roomId}/leave`);
    expect(result).toBe(mockResponse);
  });

  test("resetDemoRoom sends POST request to /rooms/:roomId/demo-reset", async () => {
    const roomId = "room-demo";
    const mockResponse = buildAxiosResponse({
      message: "Demo workspace reset",
      roomId,
    });
    mockedApi.post.mockResolvedValueOnce(mockResponse);

    const result = await resetDemoRoom(roomId);

    expect(mockedApi.post).toHaveBeenCalledWith(`/rooms/${roomId}/demo-reset`);
    expect(result).toBe(mockResponse);
  });

  test("renameRoom, deleteRoom, manageInviteLink, and joinRoomByInvite target expected endpoints", async () => {
    const roomId = "room-123";
    mockedApi.patch.mockResolvedValueOnce(buildAxiosResponse({ _id: roomId, name: "Renamed" }));
    await renameRoom(roomId, "Renamed");
    expect(mockedApi.patch).toHaveBeenCalledWith(`/rooms/${roomId}`, { name: "Renamed" });

    mockedApi.delete.mockResolvedValueOnce(buildAxiosResponse({ message: "Deleted", roomId }));
    await deleteRoom(roomId);
    expect(mockedApi.delete).toHaveBeenCalledWith(`/rooms/${roomId}`);

    mockedApi.post.mockResolvedValueOnce(buildAxiosResponse({ inviteCode: "code999" }));
    await manageInviteLink(roomId, "generate");
    expect(mockedApi.post).toHaveBeenCalledWith(`/rooms/${roomId}/invite-link`, {
      action: "generate",
    });

    mockedApi.post.mockResolvedValueOnce(buildAxiosResponse({ message: "Joined", alreadyMember: false }));
    await joinRoomByInvite("code999");
    expect(mockedApi.post).toHaveBeenCalledWith("/rooms/join/code999");
  });
});
