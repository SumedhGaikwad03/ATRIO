const BASE_ORIGINS: string[] = [
  "https://atrio.sumedhgaikwad.com",
  "https://www.atrio.sumedhgaikwad.com",
  "https://notesy-gamma.vercel.app",
  "https://atrio-gamma.vercel.app",
  "https://notesy-sumedh-gaikwads-projects.vercel.app",
  "http://localhost:3000",
  "http://localhost:5173",
];

const extraOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0 && !BASE_ORIGINS.includes(origin));

// Share one origin allowlist across Express REST CORS and Socket.io handshakes.
export const ALLOWED_ORIGINS: string[] = [...BASE_ORIGINS, ...extraOrigins];

export default ALLOWED_ORIGINS;
