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

  test("renders Watch 5-Step Demo, 5 visual step cards, Open 2nd Live Tab, Reset Demo", () => {
    const onSimulateTeammate = jest.fn();
    const onOpenSecondTab = jest.fn();
    const onResetDemo = jest.fn();

    act(() => {
      root.render(
        <DemoBanner
          roomId="room-demo-1"
          isPeerTab={false}
          hasPeerSession={true}
          currentStep={0}
          phase="idle"
          headline={null}
          activityMessage={null}
          resetting={false}
          onSimulateTeammate={onSimulateTeammate}
          onPauseDemo={jest.fn()}
          onResumeDemo={jest.fn()}
          onOpenSecondTab={onOpenSecondTab}
          onResetDemo={onResetDemo}
          onLeaveToSignup={jest.fn()}
        />
      );
    });

    expect(container.textContent).toContain("Teammate Joins");
    expect(container.textContent).toContain("Tasks Sync");
    expect(container.textContent).toContain("Try 2 Tabs");

    const buttons = Array.from(container.querySelectorAll("button"));
    act(() => {
      buttons.find((b) => b.textContent?.includes("Watch 5-Step Demo"))?.click();
      buttons.find((b) => b.textContent?.includes("Open 2nd Live Tab"))?.click();
      buttons.find((b) => b.textContent?.includes("Reset Demo"))?.click();
    });

    expect(onSimulateTeammate).toHaveBeenCalledTimes(1);
    expect(onOpenSecondTab).toHaveBeenCalledWith("room-demo-1");
    expect(onResetDemo).toHaveBeenCalledTimes(1);
  });

  test("switches cleanly between Pause Demo and Resume Demo", () => {
    const onPauseDemo = jest.fn();
    const onResumeDemo = jest.fn();

    act(() => {
      root.render(
        <DemoBanner
          roomId="room-demo-1"
          isPeerTab={false}
          hasPeerSession={true}
          currentStep={4}
          phase="tasks"
          headline="Step 4 of 5 · Shared Task Completed Live"
          activityMessage="Look at the Tasks drawer"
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

    act(() => {
      Array.from(container.querySelectorAll("button"))
        .find((b) => b.textContent?.includes("Pause Demo"))
        ?.click();
    });
    expect(onPauseDemo).toHaveBeenCalledTimes(1);

    act(() => {
      root.render(
        <DemoBanner
          roomId="room-demo-1"
          isPeerTab={false}
          hasPeerSession={true}
          currentStep={4}
          phase="paused"
          headline="Walkthrough Paused (Step 4 of 5)"
          activityMessage="Paused"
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

    act(() => {
      Array.from(container.querySelectorAll("button"))
        .find((b) => b.textContent?.includes("Resume Demo"))
        ?.click();
    });
    expect(onResumeDemo).toHaveBeenCalledTimes(1);
  });
});
