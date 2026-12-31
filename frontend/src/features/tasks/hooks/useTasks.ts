import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import type {
  ClientTask,
  EntityId,
  TaskDTO,
  UpdateTaskRequest,
  UserSummaryDTO,
} from "../../../types/contracts";
import { getCurrentUserId } from "../../../utils/auth";
import { extractApiErrorMessage } from "../../../utils/error";
import { getUsername } from "../../../utils/storage";
import * as taskService from "../services/taskService";

export interface UseTasksResult {
  tasks: ClientTask[];
  setTasks: Dispatch<SetStateAction<ClientTask[]>>;
  error: string | null;
  clearError: () => void;
  fetchTasks: () => Promise<TaskDTO[] | undefined>;
  createTask: (
    text: string,
    assignee?: UserSummaryDTO | null
  ) => Promise<TaskDTO | undefined>;
  updateTask: (taskId: EntityId, data: UpdateTaskRequest) => Promise<TaskDTO>;
  deleteTask: (taskId: EntityId) => Promise<void>;
}

export function useTasks(roomId: EntityId | undefined): UseTasksResult {
  const [tasks, setTasks] = useState<ClientTask[]>([]);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const fetchTasks = useCallback(async (): Promise<TaskDTO[] | undefined> => {
    if (!roomId) return undefined;
    try {
      const res = await taskService.getTasks(roomId);
      setTasks(res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch tasks:", err);
      setError(extractApiErrorMessage(err, "Could not load tasks."));
      return undefined;
    }
  }, [roomId]);

  const createTask = async (
    text: string,
    assignee?: UserSummaryDTO | null
  ): Promise<TaskDTO | undefined> => {
    if (!roomId) return undefined;
    const trimmedText = typeof text === "string" ? text.trim() : "";
    if (!trimmedText) return undefined;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticTask: ClientTask = {
      _id: tempId,
      text: trimmedText,
      completed: false,
      createdBy: {
        _id: getCurrentUserId(),
        username: getUsername(),
      },
      ...(assignee ? { assignee } : {}),
      isOptimistic: true,
    };

    setTasks((prev) => [...prev, optimisticTask]);

    try {
      const res = assignee?._id
        ? await taskService.createTask(roomId, trimmedText, assignee._id)
        : await taskService.createTask(roomId, trimmedText);

      setTasks((prev) => {
        if (prev.some((t) => String(t._id) === String(res.data._id))) {
          return prev.filter((t) => t._id !== tempId);
        }
        return prev.map((task) => (task._id === tempId ? res.data : task));
      });

      return res.data;
    } catch (err) {
      setTasks((prev) => prev.filter((task) => task._id !== tempId));
      setError(extractApiErrorMessage(err, "Could not add task."));
      throw err;
    }
  };

  const updateTask = async (
    taskId: EntityId,
    data: UpdateTaskRequest
  ): Promise<TaskDTO> => {
    if (!roomId) {
      throw new Error("Missing room ID");
    }

    const rollback: { previousTask: ClientTask | null } = { previousTask: null };

    setTasks((prev) =>
      prev.map((task) => {
        if (task._id !== taskId) return task;
        rollback.previousTask = task;
        return { ...task, ...data, isOptimistic: true };
      })
    );

    try {
      const res = await taskService.updateTask(roomId, taskId, data);

      setTasks((prev) =>
        prev.map((task) =>
          task._id === taskId ? { ...res.data, isOptimistic: false } : task
        )
      );

      return res.data;
    } catch (err) {
      if (rollback.previousTask) {
        const previous = rollback.previousTask;
        setTasks((prev) =>
          prev.map((task) => (task._id === taskId ? previous : task))
        );
      }
      setError(extractApiErrorMessage(err, "Could not update task."));
      throw err;
    }
  };

  const deleteTask = async (taskId: EntityId): Promise<void> => {
    if (!roomId) {
      throw new Error("Missing room ID");
    }

    const rollback: { task: ClientTask | null; index: number } = {
      task: null,
      index: -1,
    };

    setTasks((prev) => {
      rollback.index = prev.findIndex((task) => task._id === taskId);
      if (rollback.index !== -1) {
        rollback.task = prev[rollback.index];
      }
      return prev.filter((task) => task._id !== taskId);
    });

    try {
      await taskService.deleteTask(roomId, taskId);
    } catch (err) {
      if (rollback.task) {
        const restoredTask = rollback.task;
        setTasks((prev) => {
          if (prev.some((task) => task._id === taskId)) return prev;
          const next = [...prev];
          const insertAt = Math.min(Math.max(rollback.index, 0), next.length);
          next.splice(insertAt, 0, restoredTask);
          return next;
        });
      }
      setError(extractApiErrorMessage(err, "Could not delete task."));
      throw err;
    }
  };

  return {
    tasks,
    setTasks,
    error,
    clearError,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
  };
}

export default useTasks;
