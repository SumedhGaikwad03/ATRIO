import type { DemoPeerSession } from "../types/contracts";

export const STORAGE_KEYS = {
  TOKEN: "token",
  USERNAME: "username",
  USER_ID: "userId",
  BETA_SEEN: "atrio_beta_seen",
  IS_DEMO: "atrio_is_demo",
  DEMO_PEER: "atrio_demo_peer",
  DEMO_ROOM_ID: "atrio_demo_room_id",
} as const;

export interface AuthSessionInput {
  token?: string | null;
  username?: string | null;
  userId?: string | null;
  isDemo?: boolean;
  demoRoomId?: string | null;
  peerSession?: DemoPeerSession | null;
  storageScope?: "local" | "session";
}

function readTabOrLocal(key: string): string | null {
  if (typeof window !== "undefined") {
    const tabVal = window.sessionStorage.getItem(key);
    if (tabVal !== null) {
      return tabVal;
    }
  }
  return localStorage.getItem(key);
}

export const getToken = (): string | null =>
  readTabOrLocal(STORAGE_KEYS.TOKEN);

export const getUsername = (): string | null =>
  readTabOrLocal(STORAGE_KEYS.USERNAME);

export const getUserId = (): string | null =>
  readTabOrLocal(STORAGE_KEYS.USER_ID);

export const isDemoSession = (): boolean =>
  readTabOrLocal(STORAGE_KEYS.IS_DEMO) === "true";

export const isDemoPeerTab = (): boolean => {
  if (typeof window === "undefined") return false;
  return (
    window.sessionStorage.getItem(STORAGE_KEYS.IS_DEMO) === "true" &&
    Boolean(window.sessionStorage.getItem(STORAGE_KEYS.TOKEN))
  );
};

export const getDemoPeerSession = (): DemoPeerSession | null => {
  const raw = localStorage.getItem(STORAGE_KEYS.DEMO_PEER);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DemoPeerSession>;
    if (parsed.token && parsed.username && parsed.userId) {
      return {
        token: parsed.token,
        username: parsed.username,
        userId: parsed.userId,
      };
    }
  } catch {
    // Ignore malformed session entry
  }
  return null;
};

export const setAuthSession = ({
  token,
  username,
  userId,
  isDemo = false,
  demoRoomId = null,
  peerSession = null,
  storageScope = "local",
}: AuthSessionInput): void => {
  const target =
    storageScope === "session" && typeof window !== "undefined"
      ? window.sessionStorage
      : localStorage;

  if (storageScope === "local" && typeof window !== "undefined") {
    window.sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
    window.sessionStorage.removeItem(STORAGE_KEYS.USERNAME);
    window.sessionStorage.removeItem(STORAGE_KEYS.USER_ID);
    window.sessionStorage.removeItem(STORAGE_KEYS.IS_DEMO);
  }

  if (token) target.setItem(STORAGE_KEYS.TOKEN, token);
  if (username) target.setItem(STORAGE_KEYS.USERNAME, username);
  if (userId) target.setItem(STORAGE_KEYS.USER_ID, String(userId));

  if (isDemo) {
    target.setItem(STORAGE_KEYS.IS_DEMO, "true");
  } else {
    target.removeItem(STORAGE_KEYS.IS_DEMO);
  }

  if (storageScope === "local") {
    if (demoRoomId) {
      localStorage.setItem(STORAGE_KEYS.DEMO_ROOM_ID, demoRoomId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.DEMO_ROOM_ID);
    }

    if (peerSession) {
      localStorage.setItem(STORAGE_KEYS.DEMO_PEER, JSON.stringify(peerSession));
    } else {
      localStorage.removeItem(STORAGE_KEYS.DEMO_PEER);
    }
  }
};

export const activateDemoPeerFromUrl = (
  search = typeof window !== "undefined" ? window.location.search : ""
): boolean => {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(search);
  if (params.get("demoPeer") !== "1") {
    return false;
  }

  const peer = getDemoPeerSession();
  if (!peer) {
    return false;
  }

  setAuthSession({
    token: peer.token,
    username: peer.username,
    userId: peer.userId,
    isDemo: true,
    storageScope: "session",
  });
  return true;
};

export const clearAuthSession = (): void => {
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USERNAME);
  localStorage.removeItem(STORAGE_KEYS.USER_ID);
  localStorage.removeItem(STORAGE_KEYS.IS_DEMO);
  localStorage.removeItem(STORAGE_KEYS.DEMO_PEER);
  localStorage.removeItem(STORAGE_KEYS.DEMO_ROOM_ID);

  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
    window.sessionStorage.removeItem(STORAGE_KEYS.USERNAME);
    window.sessionStorage.removeItem(STORAGE_KEYS.USER_ID);
    window.sessionStorage.removeItem(STORAGE_KEYS.IS_DEMO);
  }
};

export const hasSeenBetaNotice = (): boolean =>
  Boolean(localStorage.getItem(STORAGE_KEYS.BETA_SEEN));

export const markBetaNoticeSeen = (): void => {
  localStorage.setItem(STORAGE_KEYS.BETA_SEEN, "true");
};
