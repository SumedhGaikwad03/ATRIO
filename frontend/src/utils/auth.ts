import { jwtDecode } from "jwt-decode";
import type { JwtTokenPayload } from "../types/contracts";
import { clearAuthSession, getToken, getUserId } from "./storage";

export const isTokenValid = (): boolean => {
  const token = getToken();
  if (!token) return false;

  try {
    const decoded = jwtDecode<JwtTokenPayload>(token);
    const currentTime = Date.now() / 1000;

    return typeof decoded.exp === "number" && decoded.exp > currentTime;
  } catch {
    return false;
  }
};

// Grab userId from storage first and fall back to decoding the JWT for older sessions.
export const getCurrentUserId = (): string | null => {
  const storedUserId = getUserId();
  if (storedUserId) return storedUserId;

  const token = getToken();
  if (!token) return null;

  try {
    const decoded = jwtDecode<JwtTokenPayload>(token);
    return decoded?.userId ? String(decoded.userId) : null;
  } catch {
    return null;
  }
};

export const clearAuthStorage = (): void => {
  clearAuthSession();
};

export const resolveSafeRedirect = (
  raw: string | null | undefined,
  fallback = "/rooms"
): string => {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallback;
  }
  return raw;
};
