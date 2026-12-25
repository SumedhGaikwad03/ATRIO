// centralized browser storage keys so auth and UI flags are not scattered across components and hooks
export const STORAGE_KEYS = {
  TOKEN: "token",
  USERNAME: "username",
  USER_ID: "userId",
  BETA_SEEN: "atrio_beta_seen",
};

export const getToken = () => localStorage.getItem(STORAGE_KEYS.TOKEN);

export const getUsername = () => localStorage.getItem(STORAGE_KEYS.USERNAME);

export const getUserId = () => localStorage.getItem(STORAGE_KEYS.USER_ID);

export const setAuthSession = ({ token, username, userId }) => {
  if (token) localStorage.setItem(STORAGE_KEYS.TOKEN, token);
  if (username) localStorage.setItem(STORAGE_KEYS.USERNAME, username);
  // save userId so presence indicators and optimistic task updates know who we are
  if (userId) localStorage.setItem(STORAGE_KEYS.USER_ID, userId);
};

export const clearAuthSession = () => {
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USERNAME);
  localStorage.removeItem(STORAGE_KEYS.USER_ID);
};

export const hasSeenBetaNotice = () =>
  Boolean(localStorage.getItem(STORAGE_KEYS.BETA_SEEN));

export const markBetaNoticeSeen = () => {
  localStorage.setItem(STORAGE_KEYS.BETA_SEEN, "true");
};
