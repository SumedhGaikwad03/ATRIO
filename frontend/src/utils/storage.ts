export const STORAGE_KEYS = {
  TOKEN: "token",
  USERNAME: "username",
  USER_ID: "userId",
  BETA_SEEN: "atrio_beta_seen",
} as const;

export interface AuthSessionInput {
  token?: string | null;
  username?: string | null;
  userId?: string | null;
}

export const getToken = (): string | null =>
  localStorage.getItem(STORAGE_KEYS.TOKEN);

export const getUsername = (): string | null =>
  localStorage.getItem(STORAGE_KEYS.USERNAME);

export const getUserId = (): string | null =>
  localStorage.getItem(STORAGE_KEYS.USER_ID);

export const setAuthSession = ({ token, username, userId }: AuthSessionInput): void => {
  if (token) localStorage.setItem(STORAGE_KEYS.TOKEN, token);
  if (username) localStorage.setItem(STORAGE_KEYS.USERNAME, username);
  if (userId) localStorage.setItem(STORAGE_KEYS.USER_ID, String(userId));
};

export const clearAuthSession = (): void => {
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USERNAME);
  localStorage.removeItem(STORAGE_KEYS.USER_ID);
};

export const hasSeenBetaNotice = (): boolean =>
  Boolean(localStorage.getItem(STORAGE_KEYS.BETA_SEEN));

export const markBetaNoticeSeen = (): void => {
  localStorage.setItem(STORAGE_KEYS.BETA_SEEN, "true");
};
