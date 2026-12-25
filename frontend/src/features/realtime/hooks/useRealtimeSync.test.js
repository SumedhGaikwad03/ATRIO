import React, { act } from "react";
import { createRoot } from "react-dom/client";
import socket from "../../../sockets";
import useRoomPresence from "./useRoomPresence";
import useNoteRealtime from "./useNoteRealtime";
import useTaskRealtime from "./useTaskRealtime";

const listeners = new Map();

jest.mock("../../../sockets", () => ({
  __esModule: true,
  default: {
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
  },
}));

const triggerSocket = (event, payload) => {
  listeners.get(event)?.forEach((cb) => cb(payload));
};

describe("realtime state hooks", () => {
  let container;
  let root;

  beforeAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    listeners.clear();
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

  test("useRoomPresence clears stale editing locks when an editor goes offline", () => {
    let latest;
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

    expect(latest.editingUsers).toEqual({ n1: "u2" });

    // u2 drops offline -> editing lock should be purged automatically
    act(() => {
      triggerSocket("online_users_update", ["u1"]);
    });

    expect(latest.onlineUsers).toEqual(["u1"]);
    expect(latest.editingUsers).toEqual({});
  });

  test("useNoteRealtime matches optimistic note by title, content, and user and deduplicates", () => {
    let notesState = [
      {
        _id: "temp-1",
        title: "Standup",
        content: "Done",
        user: { _id: "u1" },
        isOptimistic: true,
      },
    ];
    const setNotes = jest.fn((updater) => {
      notesState = typeof updater === "function" ? updater(notesState) : updater;
    });

    function Harness() {
      useNoteRealtime({ setNotes });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    // peer note with same title but different content should NOT hijack u1's optimistic note
    act(() => {
      triggerSocket("note_created", {
        _id: "server-peer",
        title: "Standup",
        content: "Other notes",
        user: { _id: "u2" },
      });
    });
    expect(notesState).toHaveLength(2);

    // u1's authoritative note arrives and swaps out temp-1
    act(() => {
      triggerSocket("note_created", {
        _id: "server-mine",
        title: "Standup",
        content: "Done",
        user: { _id: "u1" },
      });
    });
    expect(notesState.map((n) => n._id)).toEqual(["server-peer", "server-mine"]);
  });

  test("useTaskRealtime appends remote tasks without dropping unrelated optimistic tasks", () => {
    let tasksState = [
      {
        _id: "temp-task-1",
        text: "Write tests",
        createdBy: { _id: "u1" },
        isOptimistic: true,
      },
    ];
    const setTasks = jest.fn((updater) => {
      tasksState = typeof updater === "function" ? updater(tasksState) : updater;
    });

    function Harness() {
      useTaskRealtime({ setTasks });
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    // another user creates a task while u1's optimistic task is still in-flight
    act(() => {
      triggerSocket("task_created", {
        _id: "task-remote",
        text: "Deploy backend",
        createdBy: { _id: "u2" },
      });
    });

    expect(tasksState.map((t) => t._id)).toEqual(["temp-task-1", "task-remote"]);
  });
});
