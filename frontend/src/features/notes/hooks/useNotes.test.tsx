import { AxiosHeaders, type AxiosResponse } from "axios";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { NoteDTO } from "../../../types/contracts";
import * as noteService from "../services/noteService";
import useNotes from "./useNotes";

jest.mock("../services/noteService", () => ({
  getNotes: jest.fn(),
  createNote: jest.fn(),
  updateNote: jest.fn(),
  deleteNote: jest.fn(),
}));

const mockedNoteService = jest.mocked(noteService);
const buildAxiosResponse = <T,>(data: T): AxiosResponse<T> => ({
  data,
  status: 200,
  statusText: "OK",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

describe("features/notes/hooks/useNotes", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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
    let latest: ReturnType<typeof useNotes> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useNotes harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useNotes("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    let resolveCreate: ((value: AxiosResponse<NoteDTO>) => void) | undefined;
    mockedNoteService.createNote.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );

    let pendingPromise: Promise<void> | undefined;
    act(() => {
      pendingPromise = getLatest().createNote("  Plan  ", "  Ship P2 fixes  ");
    });

    expect(getLatest().notes).toHaveLength(1);
    expect(getLatest().notes[0].isOptimistic).toBe(true);
    const tempId = getLatest().notes[0]._id;

    const savedNote: NoteDTO = {
      _id: "note-db-1",
      title: "Plan",
      content: "Ship P2 fixes",
      room: "room-1",
      user: { _id: "user-1", username: "alice" },
      createdAt: "2026-01-01T00:00:00.000Z",
    };

    act(() => {
      getLatest().setNotes((prev) =>
        prev.map((n) => (n._id === tempId ? savedNote : n))
      );
    });

    await act(async () => {
      resolveCreate?.(buildAxiosResponse(savedNote));
      await pendingPromise;
    });

    expect(getLatest().notes).toEqual([savedNote]);
  });

  test("updateNote and deleteNote rollbacks preserve concurrent peer updates", async () => {
    let latest: ReturnType<typeof useNotes> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useNotes harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useNotes("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    mockedNoteService.getNotes.mockResolvedValueOnce(
      buildAxiosResponse([
        {
          _id: "n1",
          title: "Original",
          content: "Body",
          room: "room-1",
          user: { _id: "user-1", username: "alice" },
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ])
    );

    await act(async () => {
      await getLatest().fetchNotes();
    });

    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    let rejectUpdate: ((reason?: unknown) => void) | undefined;
    mockedNoteService.updateNote.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectUpdate = reject;
        })
    );

    let updatePromise: Promise<void> | undefined;
    act(() => {
      updatePromise = getLatest().updateNote("n1", "Edited", "New Body");
    });

    act(() => {
      getLatest().setNotes((prev) => [
        { _id: "n2", title: "Peer Note", content: "Hello" },
        ...prev,
      ]);
    });

    await act(async () => {
      rejectUpdate?.(new Error("network failure"));
      await updatePromise;
    });

    expect(getLatest().notes).toEqual([
      { _id: "n2", title: "Peer Note", content: "Hello" },
      {
        _id: "n1",
        title: "Original",
        content: "Body",
        room: "room-1",
        user: { _id: "user-1", username: "alice" },
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    let rejectDelete: ((reason?: unknown) => void) | undefined;
    mockedNoteService.deleteNote.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectDelete = reject;
        })
    );

    let deletePromise: Promise<void> | undefined;
    act(() => {
      deletePromise = getLatest().deleteNote("n1");
    });

    act(() => {
      getLatest().setNotes((prev) => [
        { _id: "n3", title: "Another Peer", content: "World" },
        ...prev,
      ]);
    });

    await act(async () => {
      rejectDelete?.(new Error("delete failed"));
      await deletePromise;
    });

    errorSpy.mockRestore();

    expect(getLatest().notes.map((n) => n._id)).toEqual(["n3", "n1", "n2"]);
  });
});
