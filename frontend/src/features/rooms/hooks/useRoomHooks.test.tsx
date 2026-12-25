import { AxiosHeaders, type AxiosResponse } from "axios";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { PopulatedRoomDTO } from "../../../types/contracts";
import * as roomService from "../services/roomService";
import useRoom from "./useRoom";
import useRooms from "./useRooms";

jest.mock("../services/roomService", () => ({
  getMyRooms: jest.fn(),
  getRoom: jest.fn(),
  createRoom: jest.fn(),
  addMember: jest.fn(),
  leaveRoom: jest.fn(),
}));

const mockedRoomService = jest.mocked(roomService);
const buildAxiosResponse = <T,>(data: T): AxiosResponse<T> => ({
  data,
  status: 200,
  statusText: "OK",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

describe("features/rooms/hooks - useRoom and useRooms", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  test("useRoom surfaces 403/404 status and friendly message when fetchRoom fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    let latest: ReturnType<typeof useRoom> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useRoom harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useRoom("room-404");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    expect(getLatest().loading).toBe(true);

    mockedRoomService.getRoom.mockRejectedValueOnce({
      response: { status: 404, data: { message: "Room not found or access denied" } },
    });

    await act(async () => {
      await getLatest().fetchRoom();
    });

    errorSpy.mockRestore();

    expect(getLatest().loading).toBe(false);
    expect(getLatest().room).toBeNull();
    expect(getLatest().error).toEqual({
      status: 404,
      message: "Room not found or access denied",
    });
  });

  test("useRoom.addMember updates room.members without triggering a redundant fetchRoom", async () => {
    const populatedRoom: PopulatedRoomDTO = {
      _id: "room-1",
      name: "Sprint",
      createdBy: "u1",
      members: [{ _id: "u1", username: "alice" }],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    mockedRoomService.getRoom.mockResolvedValueOnce(buildAxiosResponse(populatedRoom));
    mockedRoomService.addMember.mockResolvedValueOnce(
      buildAxiosResponse({
        message: "Member added successfully",
        member: { _id: "u2", username: "bob" },
      })
    );

    let latest: ReturnType<typeof useRoom> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useRoom harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useRoom("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    await act(async () => {
      await getLatest().fetchRoom();
    });

    await act(async () => {
      await getLatest().addMember("bob@example.com");
    });

    expect(mockedRoomService.getRoom).toHaveBeenCalledTimes(1);
    expect(getLatest().loading).toBe(false);
    expect(getLatest().room?.members).toEqual([
      { _id: "u1", username: "alice" },
      { _id: "u2", username: "bob" },
    ]);
  });

  test("useRooms captures readable error when initial fetch or createRoom fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    mockedRoomService.getMyRooms.mockResolvedValueOnce(buildAxiosResponse([]));

    let latest: ReturnType<typeof useRooms> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useRooms harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useRooms();
      return null;
    }

    await act(async () => {
      root.render(<Harness />);
    });

    expect(getLatest().loading).toBe(false);
    expect(getLatest().error).toBeNull();

    mockedRoomService.createRoom.mockRejectedValueOnce({
      response: { data: { message: "Room name cannot be empty" } },
    });

    await act(async () => {
      await expect(getLatest().createRoom("")).rejects.toBeDefined();
    });

    errorSpy.mockRestore();

    expect(getLatest().error).toBe("Room name cannot be empty");

    act(() => {
      getLatest().clearError();
    });
    expect(getLatest().error).toBeNull();
  });
});
