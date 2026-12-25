// utils/auth.js
import { jwtDecode } from "jwt-decode";

export const isTokenValid = () => {
  const token = localStorage.getItem("token");
  if (!token) return false;

  try {
    const decoded = jwtDecode(token);
    const currentTime = Date.now() / 1000;

    return typeof decoded.exp === "number" && decoded.exp > currentTime;
  } catch {
    return false;
  }
};

// grab userId from localStorage first, and fall back to decoding the JWT
// so existing logged-in sessions still work without forcing a re-login
export const getCurrentUserId = () => {
  const storedUserId = localStorage.getItem("userId");
  if (storedUserId) return storedUserId;

  const token = localStorage.getItem("token");
  if (!token) return null;

  try {
    const decoded = jwtDecode(token);
    return decoded?.userId ? String(decoded.userId) : null;
  } catch {
    return null;
  }
};

// wipe all auth keys together so no stale user data stays behind after logout or 401
export const clearAuthStorage = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  localStorage.removeItem("userId");
};
