import { useEffect } from "react";
import socket from "../../../sockets";

const useTaskRealtime = ({ setTasks }) => {
  useEffect(() => {
    const handleTaskCreated = (task) => {
      setTasks((prev) => {
        // skip if this task is already in state (e.g. HTTP response won the race)
        if (prev.some((t) => String(t._id) === String(task._id))) {
          return prev;
        }

        // swap our own optimistic task once the broadcast comes back from the server
        const optimisticTask = prev.find(
          (t) =>
            t.isOptimistic &&
            t.text === task.text &&
            (!t.createdBy?._id ||
              !task.createdBy?._id ||
              String(t.createdBy._id) === String(task.createdBy._id))
        );

        if (optimisticTask) {
          return prev.map((t) =>
            t._id === optimisticTask._id ? task : t
          );
        }

        // append remote tasks to match chronological order without deleting other in-flight optimistic tasks
        return [...prev, task];
      });
    };

    const handleTaskUpdated = (task) => {
      setTasks((prev) =>
        prev.map((t) =>
          String(t._id) === String(task._id) ? { ...task, isOptimistic: false } : t
        )
      );
    };

    const handleTaskDeleted = (taskId) => {
      // cuz it only receives a string we have to stringfy the id
      setTasks((prev) =>
        prev.filter((t) => String(t._id) !== String(taskId))
      );
    };

    socket.on("task_created", handleTaskCreated);
    socket.on("task_updated", handleTaskUpdated);
    socket.on("task_deleted", handleTaskDeleted);

    return () => {
      socket.off("task_created", handleTaskCreated);
      socket.off("task_updated", handleTaskUpdated);
      socket.off("task_deleted", handleTaskDeleted);
    };
  }, [setTasks]);
};

export default useTaskRealtime;
