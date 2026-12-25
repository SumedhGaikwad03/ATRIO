import { isTokenValid, getCurrentUserId, clearAuthStorage } from "./auth";

describe("utils/auth", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const createMockToken = (payload: Record<string, unknown>): string => {
    const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = btoa(JSON.stringify(payload));
    const signature = "signature";
    return `${header}.${body}.${signature}`;
  };

  describe("isTokenValid", () => {
    test("returns false when no token is present in localStorage", () => {
      expect(isTokenValid()).toBe(false);
    });

    test("returns true for a valid JWT token with a future expiration time", () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const token = createMockToken({ exp: futureExp, userId: "user-123" });

      localStorage.setItem("token", token);

      expect(isTokenValid()).toBe(true);
    });

    test("returns false for an expired JWT token", () => {
      const pastExp = Math.floor(Date.now() / 1000) - 3600;
      const token = createMockToken({ exp: pastExp, userId: "user-123" });

      localStorage.setItem("token", token);

      expect(isTokenValid()).toBe(false);
    });

    test("returns false for a malformed token string", () => {
      localStorage.setItem("token", "invalid.token.string");

      expect(isTokenValid()).toBe(false);
    });

    test("returns false for a non-JWT random string", () => {
      localStorage.setItem("token", "some-random-gibberish");

      expect(isTokenValid()).toBe(false);
    });

    test("returns false when token payload lacks an exp claim", () => {
      const token = createMockToken({ userId: "user-123" });

      localStorage.setItem("token", token);

      expect(isTokenValid()).toBe(false);
    });
  });

  describe("getCurrentUserId", () => {
    test("returns userId from localStorage when available", () => {
      localStorage.setItem("userId", "stored-user-1");

      expect(getCurrentUserId()).toBe("stored-user-1");
    });

    test("falls back to decoding userId from stored JWT token", () => {
      const token = createMockToken({
        exp: Math.floor(Date.now() / 1000) + 3600,
        userId: "jwt-user-42",
      });
      localStorage.setItem("token", token);

      expect(getCurrentUserId()).toBe("jwt-user-42");
    });

    test("returns null when neither userId nor valid JWT is present", () => {
      expect(getCurrentUserId()).toBeNull();
    });
  });

  describe("clearAuthStorage", () => {
    test("removes token, username, and userId from localStorage", () => {
      localStorage.setItem("token", "abc");
      localStorage.setItem("username", "alice");
      localStorage.setItem("userId", "user-1");

      clearAuthStorage();

      expect(localStorage.getItem("token")).toBeNull();
      expect(localStorage.getItem("username")).toBeNull();
      expect(localStorage.getItem("userId")).toBeNull();
    });
  });
});
