import { useEffect, type Dispatch, type SetStateAction } from "react";
import socket from "../../../sockets";
import type { ClientTask, EntityId, TaskDTO } from "../../../types/contracts";

export interface UseTaskRealtimeOptions {
  setTasks: Dispatch<SetStateAction<ClientTask[]>>;
}

const useTaskRealtime = ({ setTasks }: UseTaskRealtimeOptions): void => {
  useEffect(() => {
    const handleTaskCreated = (task: TaskDTO): void => {
      setTasks((prev) => {
        if (prev.some((t) => String(t._id) === String(task._id))) {
          return prev;
        }

        const optimisticTask = prev.find(
          (t) =>
            t.isOptimistic &&
            t.text === task.text &&
            (!t.createdBy?._id ||
              !task.createdBy?._id ||
              String(t.createdBy._id) === String(task.createdBy._id))
        );

        if (optimisticTask) {
          return prev.map((t) => (t._id === optimisticTask._id ? task : t));
        }

        return [...prev, task];
      });
    };

    const handleTaskUpdated = (task: TaskDTO): void => {
      setTasks((prev) =>
        prev.map((t) =>
          String(t._id) === String(task._id) ? { ...task, isOptimistic: false } : t
        )
      );
    };

    const handleTaskDeleted = (taskId: EntityId): void => {
      setTasks((prev) => prev.filter((t) => String(t._id) !== String(taskId)));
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
