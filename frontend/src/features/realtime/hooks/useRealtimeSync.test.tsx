import React, { act, type Dispatch, type SetStateAction } from "react";
import { createRoot, type Root } from "react-dom/client";
import socket from "../../../sockets";
import type { ClientNote, ClientTask } from "../../../types/contracts";
import useRoomPresence from "./useRoomPresence";
import useNoteRealtime from "./useNoteRealtime";
import useTaskRealtime from "./useTaskRealtime";

type SocketListener = (...args: unknown[]) => void;
const listeners = new Map<string, Set<SocketListener>>();

jest.mock("../../../sockets", () => ({
  __esModule: true,
  default: {
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
  },
}));

const mockedSocket = jest.mocked(socket);

const triggerSocket = (event: string, payload?: unknown) => {
  listeners.get(event)?.forEach((cb) => cb(payload));
};

describe("realtime state hooks", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    listeners.clear();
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

  test("useRoomPresence clears stale editing locks when an editor goes offline", () => {
    let latest: ReturnType<typeof useRoomPresence> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useRoomPresence harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useRoomPresence();
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      triggerSocket("online_users_update", ["u1", "u2"]);
      triggerSocket("note_editing_update", {
        noteId: "n1",
        userId: "u2",
        isEditing: true,
      });
    });

    expect(getLatest().editingUsers).toEqual({ n1: "u2" });

    act(() => {
      triggerSocket("online_users_update", ["u1"]);
    });

    expect(getLatest().onlineUsers).toEqual(["u1"]);
    expect(getLatest().editingUsers).toEqual({});
  });

  test("useNoteRealtime matches optimistic note by title, content, and user and deduplicates", () => {
    let notesState: ClientNote[] = [
      {
        _id: "temp-1",
        title: "Standup",
        content: "Done",
        user: { _id: "u1", username: "alice" },
        isOptimistic: true,
      },
    ];
    const setNotes: Dispatch<SetStateAction<ClientNote[]>> = jest.fn((updater) => {
      notesState = typeof updater === "function" ? updater(notesState) : updater;
    });

    function Harness() {
      useNoteRealtime({ setNotes });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      triggerSocket("note_created", {
        _id: "server-peer",
        title: "Standup",
        content: "Other notes",
        room: "r1",
        user: { _id: "u2", username: "bob" },
        createdAt: "2026-01-01T00:00:00.000Z",
      });
    });
    expect(notesState).toHaveLength(2);

    act(() => {
      triggerSocket("note_created", {
        _id: "server-mine",
        title: "Standup",
        content: "Done",
        room: "r1",
        user: { _id: "u1", username: "alice" },
        createdAt: "2026-01-01T00:00:00.000Z",
      });
    });
    expect(notesState.map((n) => n._id)).toEqual(["server-peer", "server-mine"]);
  });

  test("useTaskRealtime appends remote tasks without dropping unrelated optimistic tasks", () => {
    let tasksState: ClientTask[] = [
      {
        _id: "temp-task-1",
        text: "Write tests",
        completed: false,
        createdBy: { _id: "u1", username: "alice" },
        isOptimistic: true,
      },
    ];
    const setTasks: Dispatch<SetStateAction<ClientTask[]>> = jest.fn((updater) => {
      tasksState = typeof updater === "function" ? updater(tasksState) : updater;
    });

    function Harness() {
      useTaskRealtime({ setTasks });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    act(() => {
      triggerSocket("task_created", {
        _id: "task-remote",
        room: "r1",
        text: "Deploy backend",
        completed: false,
        createdBy: { _id: "u2", username: "bob" },
        completedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      });
    });

    expect(tasksState.map((t) => t._id)).toEqual(["temp-task-1", "task-remote"]);
  });
});
