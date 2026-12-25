import dotenv from "dotenv";

dotenv.config();

export interface BackendEnvConfig {
  mongoUri: string;
  jwtSecret: string;
  port: number;
  clientOrigin?: string;
  userLimitEnabled: boolean;
  userLimitRaw?: string;
}

export function loadEnv(): BackendEnvConfig {
  const mongoUri = process.env.MONGO_URI;
  const jwtSecret = process.env.JWT_SECRET;

  if (!mongoUri || !jwtSecret) {
    console.error("Missing required MONGO_URI or JWT_SECRET environment variable");
    process.exit(1);
  }

  const parsedPort = Number.parseInt(process.env.PORT || "5000", 10);

  return {
    mongoUri,
    jwtSecret,
    port: Number.isFinite(parsedPort) ? parsedPort : 5000,
    clientOrigin: process.env.CLIENT_ORIGIN?.trim() || undefined,
    userLimitEnabled: process.env.USER_LIMIT_ENABLED === "true",
    userLimitRaw: process.env.USER_LIMIT,
  };
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured");
  }
  return secret;
}
