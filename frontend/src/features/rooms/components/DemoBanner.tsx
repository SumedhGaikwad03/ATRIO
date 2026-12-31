import type { EntityId } from "../../../types/contracts";

export interface DemoBannerProps {
  roomId: EntityId;
  isPeerTab: boolean;
  hasPeerSession: boolean;
  activityMessage: string | null;
  resetting: boolean;
  onSimulateTeammate: () => void;
  onOpenSecondTab: (roomId: EntityId) => void;
  onResetDemo: () => void;
  onLeaveToSignup: () => void;
}

function DemoBanner({
  roomId,
  isPeerTab,
  hasPeerSession,
  activityMessage,
  resetting,
  onSimulateTeammate,
  onOpenSecondTab,
  onResetDemo,
  onLeaveToSignup,
}: DemoBannerProps) {
  return (
    <div className="demo-banner" role="region" aria-label="Live demo controls">
      <div className="demo-banner-info">
        <span className="demo-pill">
          {isPeerTab ? "2ND TAB · MAYA" : "LIVE SANDBOX · 2H TTL"}
        </span>
        <span className="demo-banner-text">
          {activityMessage ? (
            <strong className="demo-activity-msg">{activityMessage}</strong>
          ) : isPeerTab ? (
            "Co-editing live as Maya — edits sync across tabs via Socket.io + MongoDB."
          ) : (
            "Real Express + MongoDB + Socket.io sandbox. Click \"Simulate Teammate\" when ready, or open a 2nd tab."
          )}
        </span>
      </div>

      <div className="demo-banner-actions">
        <button
          type="button"
          className="demo-action-btn primary"
          onClick={onSimulateTeammate}
        >
          Simulate Teammate
        </button>

        {!isPeerTab && hasPeerSession && (
          <button
            type="button"
            className="demo-action-btn"
            onClick={() => onOpenSecondTab(roomId)}
          >
            Open 2nd Live Tab
          </button>
        )}

        <button
          type="button"
          className="demo-action-btn"
          onClick={onResetDemo}
          disabled={resetting}
        >
          {resetting ? "Resetting…" : "Reset Demo"}
        </button>

        {!isPeerTab && (
          <button
            type="button"
            className="demo-action-btn subtle"
            onClick={onLeaveToSignup}
          >
            Sign Up
          </button>
        )}
      </div>
    </div>
  );
}

export default DemoBanner;
