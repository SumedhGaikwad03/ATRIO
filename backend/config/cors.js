// shared list of allowed frontend origins for both Express REST and Socket.io CORS
const BASE_ORIGINS = [
  "https://notesy-sumedh-gaikwads-projects.vercel.app",
  "https://atrio-gamma.vercel.app",
  "https://atrio.sumedhgaikwad.com",
  "http://localhost:3000",
  "http://localhost:5173",
];

// append CLIENT_ORIGIN when set via environment config without duplicating entries
export const ALLOWED_ORIGINS = process.env.CLIENT_ORIGIN && !BASE_ORIGINS.includes(process.env.CLIENT_ORIGIN)
  ? [...BASE_ORIGINS, process.env.CLIENT_ORIGIN]
  : BASE_ORIGINS;

export default ALLOWED_ORIGINS;
