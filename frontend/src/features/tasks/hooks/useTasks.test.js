import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as taskService from "../services/taskService";
import useTasks from "./useTasks";

jest.mock("../services/taskService", () => ({
  getTasks: jest.fn(),
  createTask: jest.fn(),
  updateTask: jest.fn(),
  deleteTask: jest.fn(),
}));

describe("features/tasks/hooks/useTasks", () => {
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

  test("reconciles createTask cleanly when socket beat HTTP response", async () => {
    let latest;
    function Harness() {
      latest = useTasks("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    let resolveCreate;
    taskService.createTask.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );

    let createPromise;
    act(() => {
      createPromise = latest.createTask("  Ship fixes  ");
    });

    expect(latest.tasks).toHaveLength(1);
    expect(latest.tasks[0].isOptimistic).toBe(true);
    const tempId = latest.tasks[0]._id;

    const savedTask = {
      _id: "task-db-1",
      text: "Ship fixes",
      completed: false,
      createdBy: { _id: "user-1", username: "alice" },
    };

    act(() => {
      latest.setTasks((prev) =>
        prev.map((t) => (t._id === tempId ? savedTask : t))
      );
    });

    await act(async () => {
      resolveCreate({ data: savedTask });
      await createPromise;
    });

    expect(latest.tasks).toEqual([savedTask]);
  });

  test("updateTask and deleteTask rollbacks preserve concurrent peer task additions", async () => {
    let latest;
    function Harness() {
      latest = useTasks("room-1");
      return null;
    }

    act(() => {
      root.render(<Harness />);
    });

    taskService.getTasks.mockResolvedValueOnce({
      data: [{ _id: "t1", text: "Task 1", completed: false }],
    });

    await act(async () => {
      await latest.fetchTasks();
    });

    let rejectUpdate;
    taskService.updateTask.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectUpdate = reject;
        })
    );

    let updatePromise;
    act(() => {
      updatePromise = latest.updateTask("t1", { completed: true }).catch(() => {});
    });

    act(() => {
      latest.setTasks((prev) => [
        ...prev,
        { _id: "t2", text: "Peer task", completed: false },
      ]);
    });

    await act(async () => {
      rejectUpdate(new Error("fail"));
      await updatePromise;
    });

    expect(latest.tasks).toEqual([
      { _id: "t1", text: "Task 1", completed: false },
      { _id: "t2", text: "Peer task", completed: false },
    ]);

    let rejectDelete;
    taskService.deleteTask.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectDelete = reject;
        })
    );

    let deletePromise;
    act(() => {
      deletePromise = latest.deleteTask("t1").catch(() => {});
    });

    act(() => {
      latest.setTasks((prev) => [
        ...prev,
        { _id: "t3", text: "Another peer task", completed: false },
      ]);
    });

    await act(async () => {
      rejectDelete(new Error("delete fail"));
      await deletePromise;
    });

    expect(latest.tasks.map((t) => t._id)).toEqual(["t1", "t2", "t3"]);
  });
});
