import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { extractApiErrorMessage, getErrorStatus } from "./error";
import {
  STORAGE_KEYS,
  activateDemoPeerFromUrl,
  clearAuthSession,
  getToken,
  getUserId,
  getUsername,
  hasSeenBetaNotice,
  isDemoPeerTab,
  markBetaNoticeSeen,
  setAuthSession,
} from "./storage";

describe("utils/storage and utils/error", () => {
  beforeEach(() => {
    localStorage.clear();
    window.sessionStorage.clear();
  });

  test("setAuthSession and clearAuthSession manage auth keys consistently", () => {
    setAuthSession({ token: "tok-1", username: "alice", userId: "uid-1" });

    expect(getToken()).toBe("tok-1");
    expect(getUsername()).toBe("alice");
    expect(getUserId()).toBe("uid-1");
    expect(localStorage.getItem(STORAGE_KEYS.USER_ID)).toBe("uid-1");

    clearAuthSession();

    expect(getToken()).toBeNull();
    expect(getUsername()).toBeNull();
    expect(getUserId()).toBeNull();
  });

  test("beta notice flags persist independently of auth session cleanup", () => {
    expect(hasSeenBetaNotice()).toBe(false);
    markBetaNoticeSeen();
    expect(hasSeenBetaNotice()).toBe(true);

    clearAuthSession();
    expect(hasSeenBetaNotice()).toBe(true);
  });

  test("activateDemoPeerFromUrl isolates peer token in sessionStorage without overwriting primary localStorage", () => {
    setAuthSession({
      token: "primary-jwt",
      username: "demo_1",
      userId: "u-primary",
      isDemo: true,
      demoRoomId: "r-demo",
      peerSession: {
        token: "peer-jwt",
        username: "maya_1",
        userId: "u-peer",
      },
    });

    expect(activateDemoPeerFromUrl("?demoPeer=1")).toBe(true);
    expect(isDemoPeerTab()).toBe(true);
    expect(getToken()).toBe("peer-jwt");
    expect(getUsername()).toBe("maya_1");
    expect(getUserId()).toBe("u-peer");
    expect(localStorage.getItem(STORAGE_KEYS.TOKEN)).toBe("primary-jwt");
  });

  test("extractApiErrorMessage and getErrorStatus handle AxiosError, shape-like objects, and unknown errors", () => {
    const response: AxiosResponse<{ message: string }> = {
      data: { message: "Room full" },
      status: 403,
      statusText: "Forbidden",
      headers: {},
      config: { headers: new AxiosHeaders() },
    };
    const axiosErr = new AxiosError<{ message: string }>(
      "Forbidden",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      response
    );

    expect(getErrorStatus(axiosErr)).toBe(403);
    expect(extractApiErrorMessage(axiosErr, "Fallback")).toBe("Room full");

    expect(
      getErrorStatus({ response: { status: 429, data: { message: "Slow down" } } })
    ).toBe(429);
    expect(
      extractApiErrorMessage(
        { response: { status: 429, data: { message: "Slow down" } } },
        "Fallback"
      )
    ).toBe("Slow down");

    expect(getErrorStatus(new Error("boom"))).toBeNull();
    expect(extractApiErrorMessage(new Error("boom"), "Fallback")).toBe("Fallback");
  });
});
