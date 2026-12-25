import { useState, useCallback } from "react";
import * as taskService from "../services/taskService";
import { getCurrentUserId } from "../../../utils/auth";
import { getUsername } from "../../../utils/storage";

export function useTasks(roomId) {
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const fetchTasks = useCallback(async () => {
    try {
      const res = await taskService.getTasks(roomId);
      setTasks(res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch tasks:", err);
      setError(err?.response?.data?.message || "Could not load tasks.");
    }
  }, [roomId]);

  const createTask = async (text) => {
    const trimmedText = typeof text === "string" ? text.trim() : "";
    if (!trimmedText) return;

    // add a random suffix alongside timestamp so quick successive tasks never collide on tempId
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticTask = {
      _id: tempId,
      text: trimmedText,
      completed: false,
      createdBy: {
        _id: getCurrentUserId(),
        username: getUsername(),
      },
      isOptimistic: true
    };

    setTasks((prev) => [...prev, optimisticTask]);

    try {
      const res = await taskService.createTask(roomId, trimmedText);

      // swap temp task with saved task, or strip temp if socket task_created already arrived first
      setTasks((prev) => {
        if (prev.some((t) => String(t._id) === String(res.data._id))) {
          return prev.filter((t) => t._id !== tempId);
        }
        return prev.map((task) => (task._id === tempId ? res.data : task));
      });

      return res.data;
    } catch (err) {
      setTasks((prev) => prev.filter((task) => task._id !== tempId));
      setError(err?.response?.data?.message || "Could not add task.");

      throw err;
    }
  };

  const updateTask = async (taskId, data) => {
    let previousTask = null;

    // snapshot only this task so concurrent updates from teammates survive if this request fails
    setTasks((prev) =>
      prev.map((task) => {
        if (task._id !== taskId) return task;
        previousTask = task;
        return { ...task, ...data, isOptimistic: true };
      })
    );

    try {
      const res = await taskService.updateTask(roomId, taskId, data);

      setTasks((prev) =>
        prev.map((task) =>
          task._id === taskId
            ? { ...res.data, isOptimistic: false }
            : task
        )
      );

      return res.data;
    } catch (err) {
      if (previousTask) {
        setTasks((prev) =>
          prev.map((task) => (task._id === taskId ? previousTask : task))
        );
      }
      setError(err?.response?.data?.message || "Could not update task.");
      throw err;
    }
  };

  const deleteTask = async (taskId) => {
    let removedTask = null;
    let removedIndex = -1;

    // keep only the deleted task + position so rolling back never overwrites live socket changes
    setTasks((prev) => {
      removedIndex = prev.findIndex((task) => task._id === taskId);
      if (removedIndex !== -1) {
        removedTask = prev[removedIndex];
      }
      return prev.filter((task) => task._id !== taskId);
    });

    try {
      await taskService.deleteTask(roomId, taskId);
    } catch (err) {
      if (removedTask) {
        setTasks((prev) => {
          if (prev.some((task) => task._id === taskId)) return prev;
          const next = [...prev];
          const insertAt = Math.min(Math.max(removedIndex, 0), next.length);
          next.splice(insertAt, 0, removedTask);
          return next;
        });
      }
      setError(err?.response?.data?.message || "Could not delete task.");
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
    deleteTask
  };
}

export default useTasks;
