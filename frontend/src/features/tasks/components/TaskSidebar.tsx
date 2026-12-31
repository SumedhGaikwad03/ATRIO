import { useState, type Dispatch, type SetStateAction } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type {
  ClientTask,
  EntityId,
  PopulatedRoomDTO,
  UpdateTaskRequest,
  UserSummaryDTO,
} from "../../../types/contracts";
import TaskItem from "./TaskItem";

export interface TaskSidebarProps {
  show: boolean;
  setShowTasks: Dispatch<SetStateAction<boolean>>;
  room: PopulatedRoomDTO | null;
  tasks: ClientTask[];
  recentlySyncedTaskId?: EntityId | null;
  createTask: (
    text: string,
    assignee?: UserSummaryDTO | null
  ) => Promise<unknown>;
  updateTask: (taskId: EntityId, data: UpdateTaskRequest) => Promise<unknown>;
  deleteTask: (taskId: EntityId) => Promise<unknown>;
}

function TaskSidebar({
  show,
  setShowTasks,
  room,
  tasks,
  recentlySyncedTaskId = null,
  createTask,
  updateTask,
  deleteTask,
}: TaskSidebarProps) {
  const [taskText, setTaskText] = useState("");
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>("");
  const [isAdding, setIsAdding] = useState(false);

  const members = room?.members ?? [];
  const completedTasks = tasks.filter((t) => t.completed).length;
  const totalTasks = tasks.length;
  const taskProgress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const submitNewTask = async () => {
    const text = taskText.trim();
    if (!text || isAdding) return;

    setIsAdding(true);
    setTaskText("");
    const assignee =
      members.find((m) => String(m._id) === String(selectedAssigneeId)) ?? null;

    try {
      await createTask(text, assignee);
      setSelectedAssigneeId("");
    } catch {
      setTaskText((current) => current || text);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <AnimatePresence>
      {show && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowTasks(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.15)",
              backdropFilter: "blur(2px)",
              zIndex: 30,
            }}
          />

          <motion.div
            initial={{ x: -340 }}
            animate={{ x: 0 }}
            exit={{ x: -340 }}
            transition={{ type: "spring", stiffness: 280, damping: 32 }}
            className="task-sidebar"
          >
            <div className="sidebar-header">
              <div className="sidebar-title-row">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div
                    style={{
                      width: "3px",
                      height: "22px",
                      borderRadius: "99px",
                      background: "linear-gradient(to bottom,#fbbf24,#f97316)",
                    }}
                  />
                  <span className="sidebar-title">
                    Tasks{room?.name ? ` · ${room.name}` : ""}
                  </span>
                  <span className="task-count-badge">
                    {tasks.filter((t) => !t.completed).length} left
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close tasks sidebar"
                  className="sidebar-close"
                  onClick={() => setShowTasks(false)}
                >
                  ×
                </button>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${taskProgress}%` }}
                />
              </div>
              <div className="progress-label">
                <span>{completedTasks} done</span>
                <span>{totalTasks} total</span>
              </div>
            </div>

            <div className="task-list">
              {[
                ...tasks.filter((t) => !t.completed),
                ...tasks.filter((t) => t.completed),
              ].map((task) => (
                <TaskItem
                  key={task._id}
                  task={task}
                  members={members}
                  recentlySynced={Boolean(
                    recentlySyncedTaskId &&
                      String(recentlySyncedTaskId) === String(task._id)
                  )}
                  onToggle={updateTask}
                  onDelete={deleteTask}
                />
              ))}

              {tasks.length === 0 && (
                <div
                  style={{
                    textAlign: "center",
                    padding: "40px 0",
                    color: "#d4c5b0",
                  }}
                >
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 32 32"
                    fill="none"
                    style={{ margin: "0 auto 10px" }}
                  >
                    <rect
                      x="6"
                      y="4"
                      width="20"
                      height="24"
                      rx="4"
                      stroke="#fde68a"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M11 12h10M11 16h7M11 20h5"
                      stroke="#fde68a"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="23"
                      cy="23"
                      r="5"
                      fill="#fef3c7"
                      stroke="#fbbf24"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M21 23l1.5 1.5L25 21"
                      stroke="#f97316"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <p style={{ fontSize: "12px" }}>No tasks yet</p>
                </div>
              )}
            </div>

            <div
              style={{
                padding: "12px 14px 18px",
                borderTop: "1px solid rgba(253,230,138,0.4)",
              }}
            >
              {members.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    marginBottom: "8px",
                  }}
                >
                  <label
                    htmlFor="new-task-assignee"
                    style={{ fontSize: "11px", color: "#92400e", fontWeight: 600 }}
                  >
                    Assign to
                  </label>
                  <select
                    id="new-task-assignee"
                    className="task-assignee-select"
                    value={selectedAssigneeId}
                    onChange={(e) => setSelectedAssigneeId(e.target.value)}
                  >
                    <option value="">Anyone (Unassigned)</option>
                    {members.map((member) => (
                      <option key={member._id} value={member._id}>
                        @{member.username}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                <input
                  placeholder="Add a task and press Enter…"
                  aria-label="Add a task"
                  className="task-input"
                  value={taskText}
                  onChange={(e) => setTaskText(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === "Enter" && taskText.trim()) {
                      await submitNewTask();
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={!taskText.trim() || isAdding}
                  onClick={() => void submitNewTask()}
                  aria-label="Add task"
                  className="task-add-btn"
                >
                  +
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default TaskSidebar;
