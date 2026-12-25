import React, { act } from "react";
import { createRoot } from "react-dom/client";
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

describe("features/rooms/hooks - useRoom and useRooms", () => {
  let container;
  let root;

  beforeAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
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
    let latest;
    function Harness() {
      latest = useRoom("room-404");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    expect(latest.loading).toBe(true);

    roomService.getRoom.mockRejectedValueOnce({
      response: { status: 404, data: { message: "Room not found or access denied" } },
    });

    await act(async () => {
      await latest.fetchRoom();
    });

    errorSpy.mockRestore();

    expect(latest.loading).toBe(false);
    expect(latest.room).toBeNull();
    expect(latest.error).toEqual({
      status: 404,
      message: "Room not found or access denied",
    });
  });

  test("useRoom.addMember updates room.members without triggering a redundant fetchRoom", async () => {
    roomService.getRoom.mockResolvedValueOnce({
      data: {
        _id: "room-1",
        name: "Sprint",
        members: [{ _id: "u1", username: "alice" }],
      },
    });
    roomService.addMember.mockResolvedValueOnce({
      data: {
        message: "Member added successfully",
        member: { _id: "u2", username: "bob" },
      },
    });

    let latest;
    function Harness() {
      latest = useRoom("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    await act(async () => {
      await latest.fetchRoom();
    });

    await act(async () => {
      await latest.addMember("bob@example.com");
    });

    expect(roomService.getRoom).toHaveBeenCalledTimes(1);
    expect(latest.loading).toBe(false);
    expect(latest.room.members).toEqual([
      { _id: "u1", username: "alice" },
      { _id: "u2", username: "bob" },
    ]);
  });

  test("useRooms captures readable error when initial fetch or createRoom fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    roomService.getMyRooms.mockResolvedValueOnce({ data: [] });

    let latest;
    function Harness() {
      latest = useRooms();
      return null;
    }

    await act(async () => {
      root.render(<Harness />);
    });

    expect(latest.loading).toBe(false);
    expect(latest.error).toBeNull();

    roomService.createRoom.mockRejectedValueOnce({
      response: { data: { message: "Room name cannot be empty" } },
    });

    await act(async () => {
      await expect(latest.createRoom("")).rejects.toBeDefined();
    });

    errorSpy.mockRestore();

    expect(latest.error).toBe("Room name cannot be empty");

    act(() => {
      latest.clearError();
    });
    expect(latest.error).toBeNull();
  });
});
