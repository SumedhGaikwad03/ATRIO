import { AxiosHeaders, type AxiosResponse } from "axios";
import api from "../../../utils/api";
import { signup, login, startDemo, changePassword } from "./authService";

jest.mock("../../../utils/api", () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    put: jest.fn(),
  },
}));

const mockedApi = jest.mocked(api);
const buildAxiosResponse = <T,>(data: T): AxiosResponse<T> => ({
  data,
  status: 200,
  statusText: "OK",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

describe("features/auth/services/authService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("signup sends POST request to /auth/signup with payload", async () => {
    const payload = {
      username: "testuser",
      email: "test@example.com",
      password: "password123",
    };
    const mockResponse = buildAxiosResponse({ message: "User registered" });
    mockedApi.post.mockResolvedValueOnce(mockResponse);

    const result = await signup(payload);

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/signup", payload);
    expect(result).toBe(mockResponse);
  });

  test("login sends POST request to /auth/login with credentials", async () => {
    const credentials = {
      email: "test@example.com",
      password: "password123",
    };
    const mockResponse = buildAxiosResponse({
      token: "jwt-token-xyz",
      username: "testuser",
      userId: "user-1",
    });
    mockedApi.post.mockResolvedValueOnce(mockResponse);

    const result = await login(credentials);

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/login", credentials);
    expect(result).toBe(mockResponse);
  });

  test("startDemo sends POST request to /auth/demo", async () => {
    const mockResponse = buildAxiosResponse({
      token: "demo-jwt",
      username: "demo_abcd",
      userId: "u-demo",
      isDemo: true as const,
      demoRoomId: "r-demo",
      demoExpiresAt: "2026-01-01T02:00:00.000Z",
      peerSession: {
        token: "peer-jwt",
        username: "maya_abcd",
        userId: "u-peer",
      },
    });
    mockedApi.post.mockResolvedValueOnce(mockResponse);

    const result = await startDemo();

    expect(mockedApi.post).toHaveBeenCalledWith("/auth/demo");
    expect(result).toBe(mockResponse);
  });

  test("changePassword sends PUT request to /auth/password", async () => {
    const mockResponse = buildAxiosResponse({
      message: "Password updated",
      token: "fresh-jwt",
    });
    mockedApi.put.mockResolvedValueOnce(mockResponse);

    const result = await changePassword({
      currentPassword: "oldpassword",
      newPassword: "newpassword123",
    });

    expect(mockedApi.put).toHaveBeenCalledWith("/auth/password", {
      currentPassword: "oldpassword",
      newPassword: "newpassword123",
    });
    expect(result).toBe(mockResponse);
  });
});
