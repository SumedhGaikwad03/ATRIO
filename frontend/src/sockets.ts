import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "./types/contracts";
import { getToken } from "./utils/storage";

export type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const SOCKET_URL = import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") || undefined;

const socket: TypedClientSocket = io(SOCKET_URL, {
  autoConnect: false,
});

export const connectSocket = (): void => {
  socket.auth = {
    token: getToken(),
  };
  socket.connect();
};

export const refreshSocketAuth = (): void => {
  socket.auth = {
    token: getToken(),
  };
};

export const disconnectSocket = (): void => {
  if (socket.connected) {
    socket.disconnect();
  }
};

export default socket;
