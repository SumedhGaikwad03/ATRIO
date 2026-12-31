import type { ClientTask, EntityId, UpdateTaskRequest } from "../../../types/contracts";

export interface TaskItemProps {
  task: ClientTask;
  recentlySynced?: boolean;
  onToggle: (taskId: EntityId, data: UpdateTaskRequest) => Promise<unknown>;
  onDelete: (taskId: EntityId) => Promise<unknown>;
}

function TaskItem({
  task,
  recentlySynced = false,
  onToggle,
  onDelete,
}: TaskItemProps) {
  return (
    <div
      className={`task-card${recentlySynced ? " task-card-synced" : ""}`}
      style={{ opacity: task.completed && !recentlySynced ? 0.65 : 1 }}
    >
      <input
        type="checkbox"
        checked={task.completed}
        style={{
          marginTop: "2px",
          accentColor: "#f97316",
          width: "15px",
          height: "15px",
          cursor: "pointer",
          flexShrink: 0,
        }}
        onChange={async () => {
          if (task.isOptimistic) return;
          try {
            await onToggle(task._id, { completed: !task.completed });
          } catch {
            // useTasks handles rollback
          }
        }}
      />
      <div style={{ flex: 1, minWidth: 0, marginLeft: "10px" }}>
        <p
          style={{
            fontSize: "13px",
            fontWeight: 500,
            lineHeight: 1.4,
            color: task.completed ? "#a8a29e" : "#1c1917",
            textDecoration: task.completed ? "line-through" : "none",
            marginBottom: "3px",
          }}
        >
          {task.text}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          {task.createdBy?.username && (
            <p
              style={{
                fontSize: "10px",
                color: "#f97316",
                fontWeight: 500,
              }}
            >
              {task.createdBy.username}
            </p>
          )}
          {recentlySynced && (
            <span className="task-synced-pill" style={{ marginLeft: 0 }}>
              Synced live ✓
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        aria-label={`Delete task: ${task.text}`}
        className="task-delete-btn"
        onClick={async () => {
          if (task.isOptimistic) return;
          try {
            await onDelete(task._id);
          } catch {
            // useTasks handles rollback
          }
        }}
      >
        ×
      </button>
    </div>
  );
}

export default TaskItem;
