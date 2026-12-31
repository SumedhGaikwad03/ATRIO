import { motion } from "framer-motion";
import type { DemoStepPhase, EntityId } from "../../../types/contracts";

export interface DemoBannerProps {
  roomId: EntityId;
  isPeerTab: boolean;
  hasPeerSession: boolean;
  currentStep: number;
  phase: DemoStepPhase;
  activityMessage: string | null;
  resetting: boolean;
  onSimulateTeammate: () => void;
  onPauseDemo: () => void;
  onResumeDemo: () => void;
  onOpenSecondTab: (roomId: EntityId) => void;
  onResetDemo: () => void;
  onLeaveToSignup: () => void;
}

const DEMO_STEPS: ReadonlyArray<{ step: number; label: string }> = [
  { step: 1, label: "1. Teammate Joins" },
  { step: 2, label: "2. Live Edit Lock" },
  { step: 3, label: "3. Saved & Synced" },
  { step: 4, label: "4. Try 2 Tabs" },
];

function DemoBanner({
  roomId,
  isPeerTab,
  hasPeerSession,
  currentStep,
  phase,
  activityMessage,
  resetting,
  onSimulateTeammate,
  onPauseDemo,
  onResumeDemo,
  onOpenSecondTab,
  onResetDemo,
  onLeaveToSignup,
}: DemoBannerProps) {
  const isPlaying =
    phase === "joining" || phase === "editing" || phase === "synced";
  const isPaused = phase === "paused";
  const isFinished = phase === "ready";

  return (
    <div className="demo-banner" role="region" aria-label="Live demo controls">
      <div className="demo-banner-top">
        <div className="demo-banner-info">
          <span className="demo-pill">
            {isPeerTab ? "2ND TAB · MAYA" : "LIVE SANDBOX · 2H TTL"}
          </span>
          <span className="demo-banner-text">
            {activityMessage ? (
              <motion.strong
                key={activityMessage}
                initial={{ opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                className="demo-activity-msg"
              >
                {activityMessage}
              </motion.strong>
            ) : isPeerTab ? (
              "Co-editing live as Maya — any note or task change syncs to Tab 1 instantly."
            ) : (
              "Click \"Watch Guided Demo\" for a calm 4-step live tour, or open a 2nd tab to co-edit."
            )}
          </span>
        </div>

        <div className="demo-banner-actions">
          {isPlaying ? (
            <button
              type="button"
              className="demo-action-btn primary"
              onClick={onPauseDemo}
            >
              Pause Demo
            </button>
          ) : isPaused ? (
            <button
              type="button"
              className="demo-action-btn primary"
              onClick={onResumeDemo}
            >
              Resume Demo
            </button>
          ) : (
            <button
              type="button"
              className="demo-action-btn primary"
              onClick={onSimulateTeammate}
            >
              {isFinished ? "Replay Guided Demo" : "Watch Guided Demo"}
            </button>
          )}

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

      {!isPeerTab && (
        <div className="demo-stepper" aria-label="Demo walkthrough progress">
          {DEMO_STEPS.map((item) => {
            const isDone =
              (currentStep > item.step) ||
              (item.step === 4 && phase === "ready");
            const isActive =
              currentStep === item.step && !isDone;
            const statusClass = isDone
              ? "done"
              : isActive
                ? isPaused
                  ? "paused"
                  : "active"
                : "";

            return (
              <div key={item.step} className={`demo-step-pill ${statusClass}`}>
                {isActive && !isPaused && (
                  <motion.span
                    animate={{ scale: [1, 1.35, 1], opacity: [1, 0.55, 1] }}
                    transition={{ repeat: Infinity, duration: 1.2 }}
                    className="demo-step-dot"
                  />
                )}
                {isDone && <span aria-hidden="true">✓</span>}
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DemoBanner;
