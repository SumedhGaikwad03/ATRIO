import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import DemoBanner from "./DemoBanner";

describe("features/rooms/components/DemoBanner", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  test("renders Watch Guided Demo, Open 2nd Live Tab, Reset Demo, and 4-step progress strip when idle", () => {
    const onSimulateTeammate = jest.fn();
    const onPauseDemo = jest.fn();
    const onResumeDemo = jest.fn();
    const onOpenSecondTab = jest.fn();
    const onResetDemo = jest.fn();
    const onLeaveToSignup = jest.fn();

    act(() => {
      root.render(
        <DemoBanner
          roomId="room-demo-1"
          isPeerTab={false}
          hasPeerSession={true}
          currentStep={0}
          phase="idle"
          activityMessage={null}
          resetting={false}
          onSimulateTeammate={onSimulateTeammate}
          onPauseDemo={onPauseDemo}
          onResumeDemo={onResumeDemo}
          onOpenSecondTab={onOpenSecondTab}
          onResetDemo={onResetDemo}
          onLeaveToSignup={onLeaveToSignup}
        />
      );
    });

    expect(container.textContent).toContain("1. Teammate Joins");
    expect(container.textContent).toContain("4. Try 2 Tabs");

    const buttons = Array.from(container.querySelectorAll("button"));
    const watchBtn = buttons.find((b) => b.textContent?.includes("Watch Guided Demo"));
    const tabBtn = buttons.find((b) => b.textContent?.includes("Open 2nd Live Tab"));
    const resetBtn = buttons.find((b) => b.textContent?.includes("Reset Demo"));

    act(() => {
      watchBtn?.click();
      tabBtn?.click();
      resetBtn?.click();
    });

    expect(onSimulateTeammate).toHaveBeenCalledTimes(1);
    expect(onOpenSecondTab).toHaveBeenCalledWith("room-demo-1");
    expect(onResetDemo).toHaveBeenCalledTimes(1);
  });

  test("switches button between Pause Demo and Resume Demo across active and paused phases", () => {
    const onPauseDemo = jest.fn();
    const onResumeDemo = jest.fn();

    act(() => {
      root.render(
        <DemoBanner
          roomId="room-demo-1"
          isPeerTab={false}
          hasPeerSession={true}
          currentStep={2}
          phase="editing"
          activityMessage="Step 2 of 4: Maya opened a live edit lock"
          resetting={false}
          onSimulateTeammate={jest.fn()}
          onPauseDemo={onPauseDemo}
          onResumeDemo={onResumeDemo}
          onOpenSecondTab={jest.fn()}
          onResetDemo={jest.fn()}
          onLeaveToSignup={jest.fn()}
        />
      );
    });

    const pauseBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Pause Demo")
    );
    act(() => {
      pauseBtn?.click();
    });
    expect(onPauseDemo).toHaveBeenCalledTimes(1);

    act(() => {
      root.render(
        <DemoBanner
          roomId="room-demo-1"
          isPeerTab={false}
          hasPeerSession={true}
          currentStep={2}
          phase="paused"
          activityMessage="Paused at Step 2 of 4"
          resetting={false}
          onSimulateTeammate={jest.fn()}
          onPauseDemo={onPauseDemo}
          onResumeDemo={onResumeDemo}
          onOpenSecondTab={jest.fn()}
          onResetDemo={jest.fn()}
          onLeaveToSignup={jest.fn()}
        />
      );
    });

    const resumeBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Resume Demo")
    );
    act(() => {
      resumeBtn?.click();
    });
    expect(onResumeDemo).toHaveBeenCalledTimes(1);
  });
});
