import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as noteService from "../services/noteService";
import useNotes from "./useNotes";

jest.mock("../services/noteService", () => ({
  getNotes: jest.fn(),
  createNote: jest.fn(),
  updateNote: jest.fn(),
  deleteNote: jest.fn(),
}));

describe("features/notes/hooks/useNotes", () => {
  let container;
  let root;

  beforeAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("userId", "user-1");
    localStorage.setItem("username", "alice");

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

  test("reconciles createNote cleanly even when socket arrives before HTTP response", async () => {
    let latest;
    function Harness() {
      latest = useNotes("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    let resolveCreate;
    noteService.createNote.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );

    let pendingPromise;
    act(() => {
      pendingPromise = latest.createNote("  Plan  ", "  Ship P2 fixes  ");
    });

    expect(latest.notes).toHaveLength(1);
    expect(latest.notes[0].isOptimistic).toBe(true);
    const tempId = latest.notes[0]._id;

    // simulate socket note_created arriving before the HTTP response resolves
    const savedNote = {
      _id: "note-db-1",
      title: "Plan",
      content: "Ship P2 fixes",
      room: "room-1",
      user: { _id: "user-1", username: "alice" },
    };

    act(() => {
      latest.setNotes((prev) =>
        prev.map((n) => (n._id === tempId ? savedNote : n))
      );
    });

    await act(async () => {
      resolveCreate({ data: savedNote });
      await pendingPromise;
    });

    expect(latest.notes).toEqual([savedNote]);
  });

  test("updateNote and deleteNote rollbacks preserve concurrent peer updates", async () => {
    let latest;
    function Harness() {
      latest = useNotes("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    noteService.getNotes.mockResolvedValueOnce({
      data: [{ _id: "n1", title: "Original", content: "Body" }],
    });

    await act(async () => {
      await latest.fetchNotes();
    });

    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    let rejectUpdate;
    noteService.updateNote.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectUpdate = reject;
        })
    );

    let updatePromise;
    act(() => {
      updatePromise = latest.updateNote("n1", "Edited", "New Body");
    });

    // simulate another collaborator adding n2 while our update is in flight
    act(() => {
      latest.setNotes((prev) => [
        { _id: "n2", title: "Peer Note", content: "Hello" },
        ...prev,
      ]);
    });

    await act(async () => {
      rejectUpdate(new Error("network failure"));
      await updatePromise;
    });

    // n1 rolled back to Original while peer note n2 survived intact
    expect(latest.notes).toEqual([
      { _id: "n2", title: "Peer Note", content: "Hello" },
      { _id: "n1", title: "Original", content: "Body" },
    ]);

    let rejectDelete;
    noteService.deleteNote.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectDelete = reject;
        })
    );

    let deletePromise;
    act(() => {
      deletePromise = latest.deleteNote("n1");
    });

    // peer note n3 arrives while delete is in flight
    act(() => {
      latest.setNotes((prev) => [
        { _id: "n3", title: "Another Peer", content: "World" },
        ...prev,
      ]);
    });

    await act(async () => {
      rejectDelete(new Error("delete failed"));
      await deletePromise;
    });

    errorSpy.mockRestore();

    // n1 was restored at its original index (1) while keeping peer notes n3 and n2
    expect(latest.notes.map((n) => n._id)).toEqual(["n3", "n1", "n2"]);
  });
});
