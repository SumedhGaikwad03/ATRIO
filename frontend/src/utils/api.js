import axios from "axios";
import { clearAuthStorage } from "./auth";
import { getToken } from "./storage";
import { disconnectSocket } from "../sockets";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

api.interceptors.request.use((config) => {
  const token = getToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // clear the full session and drop the socket when the server rejects our token
      clearAuthStorage();
      disconnectSocket();
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;
