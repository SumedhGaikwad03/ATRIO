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

  test("renders Simulate Teammate, Open 2nd Live Tab, Reset Demo, and invokes handlers", () => {
    const onSimulateTeammate = jest.fn();
    const onOpenSecondTab = jest.fn();
    const onResetDemo = jest.fn();
    const onLeaveToSignup = jest.fn();

    act(() => {
      root.render(
        <DemoBanner
          roomId="room-demo-1"
          isPeerTab={false}
          hasPeerSession={true}
          activityMessage="Maya joined the room"
          resetting={false}
          onSimulateTeammate={onSimulateTeammate}
          onOpenSecondTab={onOpenSecondTab}
          onResetDemo={onResetDemo}
          onLeaveToSignup={onLeaveToSignup}
        />
      );
    });

    expect(container.textContent).toContain("Maya joined the room");
    const buttons = Array.from(container.querySelectorAll("button"));
    const simBtn = buttons.find((b) => b.textContent?.includes("Simulate Teammate"));
    const tabBtn = buttons.find((b) => b.textContent?.includes("Open 2nd Live Tab"));
    const resetBtn = buttons.find((b) => b.textContent?.includes("Reset Demo"));

    act(() => {
      simBtn?.click();
      tabBtn?.click();
      resetBtn?.click();
    });

    expect(onSimulateTeammate).toHaveBeenCalledTimes(1);
    expect(onOpenSecondTab).toHaveBeenCalledWith("room-demo-1");
    expect(onResetDemo).toHaveBeenCalledTimes(1);
  });
});
