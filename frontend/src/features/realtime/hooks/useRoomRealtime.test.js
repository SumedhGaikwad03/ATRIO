import React, { act } from "react";
import { createRoot } from "react-dom/client";
import socket, { connectSocket, disconnectSocket } from "../../../sockets";
import { clearAuthStorage } from "../../../utils/auth";
import useRoomRealtime from "./useRoomRealtime";

const listeners = new Map();

jest.mock("../../../sockets", () => ({
  __esModule: true,
  default: {
    connected: false,
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
  },
  connectSocket: jest.fn(),
  disconnectSocket: jest.fn(),
}));

jest.mock("../../../utils/auth", () => ({
  clearAuthStorage: jest.fn(),
}));

const triggerSocket = (event, payload) => {
  listeners.get(event)?.forEach((cb) => cb(payload));
};

describe("features/realtime/hooks/useRoomRealtime", () => {
  let container;
  let root;

  beforeAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    listeners.clear();
    socket.connected = false;
    // CRA Jest enables resetMocks: true, so bind listener tracking in beforeEach
    socket.on.mockImplementation((event, cb) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(cb);
    });
    socket.off.mockImplementation((event, cb) => {
      listeners.get(event)?.delete(cb);
    });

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

  test("connects, joins on initial connect and reconnect, and cleans up on unmount", () => {
    const setRoom = jest.fn();

    function Harness({ roomId }) {
      useRoomRealtime({ roomId, setRoom });
      return null;
    }

    act(() => {
      root.render(<Harness roomId="room-1" />);
    });

    expect(connectSocket).toHaveBeenCalledTimes(1);
    expect(socket.emit).not.toHaveBeenCalledWith("join_room", "room-1");

    act(() => {
      triggerSocket("connect");
    });
    expect(socket.emit).toHaveBeenCalledWith("join_room", "room-1");

    // simulate reconnect later
    act(() => {
      triggerSocket("connect");
    });
    expect(socket.emit).toHaveBeenCalledTimes(2);

    act(() => {
      root.unmount();
    });
    expect(socket.emit).toHaveBeenCalledWith("leave_room", "room-1");
    expect(socket.off).toHaveBeenCalledWith("connect", expect.any(Function));
    expect(socket.off).toHaveBeenCalledWith("member_added", expect.any(Function));
    expect(socket.off).toHaveBeenCalledWith("memberLeft", expect.any(Function));
  });

  test("updates room members live on member_added and memberLeft events", () => {
    let roomState = {
      _id: "room-1",
      members: [{ _id: "u1", username: "alice" }],
    };
    const setRoom = jest.fn((updater) => {
      roomState = typeof updater === "function" ? updater(roomState) : updater;
    });

    function Harness() {
      useRoomRealtime({ roomId: "room-1", setRoom });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      triggerSocket("member_added", { userId: "u2", username: "bob" });
    });
    expect(roomState.members).toEqual([
      { _id: "u1", username: "alice" },
      { _id: "u2", username: "bob" },
    ]);

    // duplicate member_added should be ignored
    act(() => {
      triggerSocket("member_added", { userId: "u2", username: "bob" });
    });
    expect(roomState.members).toHaveLength(2);

    act(() => {
      triggerSocket("memberLeft", { roomId: "room-1", userId: "u2" });
    });
    expect(roomState.members).toEqual([{ _id: "u1", username: "alice" }]);
  });

  test("clears auth and triggers onAuthError when socket auth fails", () => {
    const onAuthError = jest.fn();

    function Harness() {
      useRoomRealtime({ roomId: "room-1", onAuthError });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      triggerSocket("connect_error", { message: "Authentication error" });
    });

    expect(clearAuthStorage).toHaveBeenCalledTimes(1);
    expect(disconnectSocket).toHaveBeenCalledTimes(1);
    expect(onAuthError).toHaveBeenCalledTimes(1);
  });
});
