import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import ErrorToast from "./ErrorToast";
import ModalShell from "./ModalShell";
import PrivateRoute from "./PrivateRoute";
import { isTokenValid } from "../../utils/auth";

jest.mock("../../utils/auth", () => ({
  isTokenValid: jest.fn(),
}));

jest.mock(
  "react-router-dom",
  () => ({
    Navigate: ({ to }: { to: string }) => <div data-testid="redirect" data-to={to} />,
  }),
  { virtual: true }
);

const mockedIsTokenValid = jest.mocked(isTokenValid);

describe("components/common - PrivateRoute and ErrorToast", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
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

  test("PrivateRoute redirects to /login when token is expired or invalid", () => {
    mockedIsTokenValid.mockReturnValue(false);

    act(() => {
      root.render(
        <PrivateRoute>
          <div>Protected Content</div>
        </PrivateRoute>
      );
    });

    const redirect = container.querySelector('[data-testid="redirect"]');
    expect(redirect).not.toBeNull();
    expect(redirect?.getAttribute("data-to")).toBe("/login");
    expect(container.textContent).not.toContain("Protected Content");
  });

  test("PrivateRoute renders children when token is valid", () => {
    mockedIsTokenValid.mockReturnValue(true);

    act(() => {
      root.render(
        <PrivateRoute>
          <div>Protected Content</div>
        </PrivateRoute>
      );
    });

    expect(container.textContent).toContain("Protected Content");
  });

  test("ErrorToast renders alert and triggers onDismiss when clicked", () => {
    const onDismiss = jest.fn();

    act(() => {
      root.render(<ErrorToast message="Failed to save" onDismiss={onDismiss} />);
    });

    const alertEl = container.querySelector('[role="alert"]');
    expect(alertEl).not.toBeNull();
    expect(alertEl?.textContent).toContain("Failed to save");

    const closeBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Dismiss notification"]'
    );
    act(() => {
      closeBtn?.click();
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test("ModalShell closes on Escape key and backdrop click without closing on inner card click", () => {
    const onClose = jest.fn();

    act(() => {
      root.render(
        <ModalShell show={true} onClose={onClose} ariaLabel="Test Modal">
          <div data-testid="inner">Inside Modal</div>
        </ModalShell>
      );
    });

    const inner = container.querySelector<HTMLDivElement>('[data-testid="inner"]');
    act(() => {
      inner?.click();
    });
    expect(onClose).not.toHaveBeenCalled();

    const backdrop = container.querySelector<HTMLDivElement>('[role="dialog"]');
    act(() => {
      backdrop?.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
