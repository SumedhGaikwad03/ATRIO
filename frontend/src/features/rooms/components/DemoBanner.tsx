import { motion } from "framer-motion";
import type { DemoStepPhase, EntityId } from "../../../types/contracts";

export interface DemoBannerProps {
  roomId: EntityId;
  isPeerTab: boolean;
  hasPeerSession: boolean;
  currentStep: number;
  phase: DemoStepPhase;
  headline: string | null;
  activityMessage: string | null;
  resetting: boolean;
  onSimulateTeammate: () => void;
  onPauseDemo: () => void;
  onResumeDemo: () => void;
  onOpenSecondTab: (roomId: EntityId) => void;
  onResetDemo: () => void;
  onLeaveToSignup: () => void;
}

const DEMO_STEPS: ReadonlyArray<{
  step: number;
  title: string;
  subtitle: string;
}> = [
  { step: 1, title: "Teammate Joins", subtitle: "Maya connects online" },
  { step: 2, title: "Live Edit Lock", subtitle: "Stops edit conflicts" },
  { step: 3, title: "Note Synced", subtitle: "Saved & pushed live" },
  { step: 4, title: "Tasks Sync", subtitle: "Checklist updates live" },
  { step: 5, title: "Try 2 Tabs", subtitle: "Co-edit side-by-side" },
];

function DemoBanner({
  roomId,
  isPeerTab,
  hasPeerSession,
  currentStep,
  phase,
  headline,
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
    phase === "joining" ||
    phase === "editing" ||
    phase === "synced" ||
    phase === "tasks";
  const isPaused = phase === "paused";
  const isFinished = phase === "ready";

  const displayHeadline = isPeerTab
    ? "2nd Browser Window Connected as Maya"
    : headline ||
      "Interactive Live Sandbox — See Notes, Presence & Tasks Sync Step by Step";

  const displayMessage = isPeerTab
    ? "Create, edit, or check off tasks in this window and watch your first tab update instantaneously."
    : activityMessage ||
      "Click 'Watch 5-Step Demo' to watch teammate presence, note edit locks, real-time note updates, and live Task syncing in clear stages.";

  return (
    <section className="demo-banner-shell" role="region" aria-label="Live demo walkthrough">
      <div className="demo-banner-card">
        <div className="demo-banner-top">
          <div className="demo-banner-copy">
            <div className="demo-badge-row">
              <span className="demo-pill">
                {isPeerTab ? "2ND TAB · MAYA" : "LIVE SANDBOX · 2H AUTO-EXPIRY"}
              </span>
              {!isPeerTab && currentStep > 0 && (
                <span className="demo-step-counter">
                  Step {currentStep} of {DEMO_STEPS.length}
                </span>
              )}
            </div>

            <motion.h2
              key={displayHeadline}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              className="demo-headline"
            >
              {displayHeadline}
            </motion.h2>

            <p className="demo-subtext">{displayMessage}</p>
          </div>

          <div className="demo-banner-actions">
            {isPlaying ? (
              <button
                type="button"
                className="demo-action-btn primary large"
                onClick={onPauseDemo}
              >
                Pause Demo
              </button>
            ) : isPaused ? (
              <button
                type="button"
                className="demo-action-btn primary large"
                onClick={onResumeDemo}
              >
                Resume Demo
              </button>
            ) : (
              <button
                type="button"
                className="demo-action-btn primary large"
                onClick={onSimulateTeammate}
              >
                {isFinished ? "Replay 5-Step Demo" : "Watch 5-Step Demo"}
              </button>
            )}

            {!isPeerTab && hasPeerSession && (
              <button
                type="button"
                className="demo-action-btn large"
                onClick={() => onOpenSecondTab(roomId)}
              >
                Open 2nd Live Tab
              </button>
            )}

            <button
              type="button"
              className="demo-action-btn large"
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
          <div className="demo-stepper-grid" aria-label="Demo walkthrough steps">
            {DEMO_STEPS.map((item) => {
              const isDone =
                currentStep > item.step ||
                (item.step === 5 && phase === "ready");
              const isActive = currentStep === item.step && !isDone;
              const statusClass = isDone
                ? "done"
                : isActive
                  ? isPaused
                    ? "paused"
                    : "active"
                  : "";

              return (
                <div key={item.step} className={`demo-step-box ${statusClass}`}>
                  <div className="demo-step-box-head">
                    <span className="demo-step-num">
                      {isDone ? "✓" : item.step}
                    </span>
                    <span className="demo-step-title">{item.title}</span>
                    {isActive && !isPaused && (
                      <motion.span
                        animate={{ scale: [1, 1.4, 1], opacity: [1, 0.45, 1] }}
                        transition={{ repeat: Infinity, duration: 1.1 }}
                        className="demo-step-dot"
                      />
                    )}
                  </div>
                  <p className="demo-step-sub">{item.subtitle}</p>
                  <div className="demo-step-bar">
                    <div
                      className="demo-step-bar-fill"
                      style={{
                        width: isDone ? "100%" : isActive ? "65%" : "0%",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default DemoBanner;
