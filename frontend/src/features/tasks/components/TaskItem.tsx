import type {
  ClientTask,
  EntityId,
  UpdateTaskRequest,
  UserSummaryDTO,
} from "../../../types/contracts";

export interface TaskItemProps {
  task: ClientTask;
  members?: UserSummaryDTO[];
  recentlySynced?: boolean;
  onToggle: (taskId: EntityId, data: UpdateTaskRequest) => Promise<unknown>;
  onDelete: (taskId: EntityId) => Promise<unknown>;
}

function TaskItem({
  task,
  members = [],
  recentlySynced = false,
  onToggle,
  onDelete,
}: TaskItemProps) {
  const assigneeId = task.assignee?._id ? String(task.assignee._id) : "";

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
            marginBottom: "4px",
          }}
        >
          {task.text}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          {task.createdBy?.username && (
            <span
              style={{
                fontSize: "10px",
                color: "#a8a29e",
                fontWeight: 500,
              }}
            >
              by {task.createdBy.username}
            </span>
          )}

          {members.length > 0 && (
            <select
              aria-label={`Assign task: ${task.text}`}
              value={assigneeId}
              disabled={Boolean(task.isOptimistic)}
              className="task-assignee-select"
              onChange={async (e) => {
                if (task.isOptimistic) return;
                const nextAssigneeId = e.target.value || null;
                try {
                  await onToggle(task._id, { assigneeId: nextAssigneeId });
                } catch {
                  // useTasks handles rollback
                }
              }}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member._id} value={member._id}>
                  @{member.username}
                </option>
              ))}
            </select>
          )}

          {!members.length && task.assignee?.username && (
            <span className="task-assignee-chip">@{task.assignee.username}</span>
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
