import { AnimatePresence, motion } from "framer-motion";
import type {
  ActivityCategory,
  WorkspaceNotificationPayload,
} from "../../../types/contracts";

export interface ActivityFeedPopoverProps {
  show: boolean;
  activities: WorkspaceNotificationPayload[];
  onClose: () => void;
}

const CATEGORY_ICON: Record<ActivityCategory, string> = {
  note: "📝",
  task: "☑",
  member: "👥",
  room: "🏛",
};

function formatRelativeTime(isoDate: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000)
  );
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function ActivityFeedPopover({
  show,
  activities,
  onClose,
}: ActivityFeedPopoverProps) {
  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.16 }}
          className="activity-popover"
          aria-label="Recent room activity"
        >
          <div className="activity-popover-header">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "14px" }}>🕒</span>
              <span className="activity-popover-title">Recent Activity</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close activity feed"
              className="activity-popover-close"
            >
              ×
            </button>
          </div>

          <div className="activity-popover-list">
            {activities.length === 0 ? (
              <div className="activity-empty">
                No room activity recorded yet. Create or update a note or task
                to see live events here.
              </div>
            ) : (
              activities.map((item) => (
                <div key={item.id} className="activity-item">
                  <span
                    className={`activity-dot activity-dot-${item.kind}`}
                    aria-hidden="true"
                  />
                  <span className="activity-icon" aria-hidden="true">
                    {item.category ? CATEGORY_ICON[item.category] : "•"}
                  </span>
                  <div className="activity-body">
                    <p className="activity-msg">{item.message}</p>
                    <span className="activity-time">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export default ActivityFeedPopover;
