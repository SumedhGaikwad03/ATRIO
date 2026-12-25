import { AxiosHeaders, type AxiosResponse } from "axios";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { TaskDTO } from "../../../types/contracts";
import * as taskService from "../services/taskService";
import useTasks from "./useTasks";

jest.mock("../services/taskService", () => ({
  getTasks: jest.fn(),
  createTask: jest.fn(),
  updateTask: jest.fn(),
  deleteTask: jest.fn(),
}));

const mockedTaskService = jest.mocked(taskService);
const buildAxiosResponse = <T,>(data: T): AxiosResponse<T> => ({
  data,
  status: 200,
  statusText: "OK",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

describe("features/tasks/hooks/useTasks", () => {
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

  test("reconciles createTask cleanly when socket beat HTTP response", async () => {
    let latest: ReturnType<typeof useTasks> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useTasks harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useTasks("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    let resolveCreate: ((value: AxiosResponse<TaskDTO>) => void) | undefined;
    mockedTaskService.createTask.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );

    let createPromise: Promise<TaskDTO | undefined> | undefined;
    act(() => {
      createPromise = getLatest().createTask("  Ship fixes  ");
    });

    expect(getLatest().tasks).toHaveLength(1);
    expect(getLatest().tasks[0].isOptimistic).toBe(true);
    const tempId = getLatest().tasks[0]._id;

    const savedTask: TaskDTO = {
      _id: "task-db-1",
      room: "room-1",
      text: "Ship fixes",
      completed: false,
      createdBy: { _id: "user-1", username: "alice" },
      completedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    act(() => {
      getLatest().setTasks((prev) =>
        prev.map((t) => (t._id === tempId ? savedTask : t))
      );
    });

    await act(async () => {
      resolveCreate?.(buildAxiosResponse(savedTask));
      await createPromise;
    });

    expect(getLatest().tasks).toEqual([savedTask]);
  });

  test("updateTask and deleteTask rollbacks preserve concurrent peer task additions", async () => {
    let latest: ReturnType<typeof useTasks> | undefined;
    const getLatest = () => {
      if (!latest) throw new Error("useTasks harness did not mount");
      return latest;
    };

    function Harness() {
      latest = useTasks("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    const initialTask: TaskDTO = {
      _id: "t1",
      room: "room-1",
      text: "Task 1",
      completed: false,
      createdBy: { _id: "user-1", username: "alice" },
      completedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    mockedTaskService.getTasks.mockResolvedValueOnce(buildAxiosResponse([initialTask]));

    await act(async () => {
      await getLatest().fetchTasks();
    });

    let rejectUpdate: ((reason?: unknown) => void) | undefined;
    mockedTaskService.updateTask.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectUpdate = reject;
        })
    );

    let updatePromise: Promise<unknown> | undefined;
    act(() => {
      updatePromise = getLatest()
        .updateTask("t1", { completed: true })
        .catch(() => {});
    });

    act(() => {
      getLatest().setTasks((prev) => [
        ...prev,
        { _id: "t2", text: "Peer task", completed: false },
      ]);
    });

    await act(async () => {
      rejectUpdate?.(new Error("fail"));
      await updatePromise;
    });

    expect(getLatest().tasks).toEqual([
      initialTask,
      { _id: "t2", text: "Peer task", completed: false },
    ]);

    let rejectDelete: ((reason?: unknown) => void) | undefined;
    mockedTaskService.deleteTask.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectDelete = reject;
        })
    );

    let deletePromise: Promise<unknown> | undefined;
    act(() => {
      deletePromise = getLatest().deleteTask("t1").catch(() => {});
    });

    act(() => {
      getLatest().setTasks((prev) => [
        ...prev,
        { _id: "t3", text: "Another peer task", completed: false },
      ]);
    });

    await act(async () => {
      rejectDelete?.(new Error("delete fail"));
      await deletePromise;
    });

    expect(getLatest().tasks.map((t) => t._id)).toEqual(["t1", "t2", "t3"]);
  });
});
