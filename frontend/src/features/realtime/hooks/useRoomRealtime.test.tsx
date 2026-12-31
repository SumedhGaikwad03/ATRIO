import { act, type Dispatch, type SetStateAction } from "react";
import { createRoot, type Root } from "react-dom/client";
import socket, { connectSocket, disconnectSocket } from "../../../sockets";
import type { PopulatedRoomDTO } from "../../../types/contracts";
import { clearAuthStorage } from "../../../utils/auth";
import useRoomRealtime from "./useRoomRealtime";

type SocketListener = (...args: unknown[]) => void;
const listeners = new Map<string, Set<SocketListener>>();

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

const mockedSocket = jest.mocked(socket);

const triggerSocket = (event: string, payload?: unknown) => {
  listeners.get(event)?.forEach((cb) => cb(payload));
};

describe("features/realtime/hooks/useRoomRealtime", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    listeners.clear();
    (mockedSocket as { connected: boolean }).connected = false;
    (mockedSocket.on as unknown as jest.Mock).mockImplementation(
      (event: string, cb: SocketListener) => {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event)?.add(cb);
        return mockedSocket;
      }
    );
    (mockedSocket.off as unknown as jest.Mock).mockImplementation(
      (event: string, cb: SocketListener) => {
        listeners.get(event)?.delete(cb);
        return mockedSocket;
      }
    );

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
    const setRoom: Dispatch<SetStateAction<PopulatedRoomDTO | null>> = jest.fn();

    function Harness({ roomId }: { roomId: string }) {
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
    let roomState: PopulatedRoomDTO | null = {
      _id: "room-1",
      name: "Room 1",
      createdBy: "u1",
      members: [{ _id: "u1", username: "alice" }],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const setRoom: Dispatch<SetStateAction<PopulatedRoomDTO | null>> = jest.fn(
      (updater) => {
        roomState = typeof updater === "function" ? updater(roomState) : updater;
      }
    );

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
    expect(roomState?.members).toEqual([
      { _id: "u1", username: "alice" },
      { _id: "u2", username: "bob" },
    ]);

    act(() => {
      triggerSocket("member_added", { userId: "u2", username: "bob" });
    });
    expect(roomState?.members).toHaveLength(2);

    act(() => {
      triggerSocket("memberLeft", { roomId: "room-1", userId: "u2" });
    });
    expect(roomState?.members).toEqual([{ _id: "u1", username: "alice" }]);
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

  test("applies room_updated renames and invokes onRoomDeleted on owner delete", () => {
    let roomState: PopulatedRoomDTO | null = {
      _id: "room-1",
      name: "Initial",
      createdBy: "u1",
      members: [{ _id: "u1", username: "alice" }],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const setRoom: Dispatch<SetStateAction<PopulatedRoomDTO | null>> = jest.fn(
      (updater) => {
        roomState = typeof updater === "function" ? updater(roomState) : updater;
      }
    );
    const onRoomDeleted = jest.fn();

    function Harness() {
      useRoomRealtime({ roomId: "room-1", setRoom, onRoomDeleted });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      triggerSocket("room_updated", {
        roomId: "room-1",
        name: "Renamed Live",
        updatedAt: "2026-01-01T01:00:00.000Z",
      });
    });

    expect(roomState?.name).toBe("Renamed Live");

    act(() => {
      triggerSocket("room_deleted", {
        roomId: "room-1",
        message: "Deleted by owner",
      });
    });

    expect(onRoomDeleted).toHaveBeenCalledWith({
      roomId: "room-1",
      message: "Deleted by owner",
    });
  });
});
