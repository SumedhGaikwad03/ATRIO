const BASE_ORIGINS: string[] = [
  "https://notesy-sumedh-gaikwads-projects.vercel.app",
  "https://atrio-gamma.vercel.app",
  "https://atrio.sumedhgaikwad.com",
  "http://localhost:3000",
  "http://localhost:5173",
];

const clientOrigin = process.env.CLIENT_ORIGIN?.trim();

// Share one origin allowlist across Express REST CORS and Socket.io handshakes.
export const ALLOWED_ORIGINS: string[] =
  clientOrigin && !BASE_ORIGINS.includes(clientOrigin)
    ? [...BASE_ORIGINS, clientOrigin]
    : BASE_ORIGINS;

export default ALLOWED_ORIGINS;
