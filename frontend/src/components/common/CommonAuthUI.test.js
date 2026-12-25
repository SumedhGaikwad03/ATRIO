import React, { act } from "react";
import { createRoot } from "react-dom/client";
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
    Navigate: ({ to }) => <div data-testid="redirect" data-to={to} />,
  }),
  { virtual: true }
);

describe("components/common - PrivateRoute and ErrorToast", () => {
  let container;
  let root;

  beforeAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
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
    isTokenValid.mockReturnValue(false);

    act(() => {
      root.render(
        <PrivateRoute>
          <div>Protected Content</div>
        </PrivateRoute>
      );
    });

    const redirect = container.querySelector('[data-testid="redirect"]');
    expect(redirect).not.toBeNull();
    expect(redirect.getAttribute("data-to")).toBe("/login");
    expect(container.textContent).not.toContain("Protected Content");
  });

  test("PrivateRoute renders children when token is valid", () => {
    isTokenValid.mockReturnValue(true);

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
    expect(alertEl.textContent).toContain("Failed to save");

    const closeBtn = container.querySelector('button[aria-label="Dismiss notification"]');
    act(() => {
      closeBtn.click();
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

    const inner = container.querySelector('[data-testid="inner"]');
    act(() => {
      inner.click();
    });
    expect(onClose).not.toHaveBeenCalled();

    const backdrop = container.querySelector('[role="dialog"]');
    act(() => {
      backdrop.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
