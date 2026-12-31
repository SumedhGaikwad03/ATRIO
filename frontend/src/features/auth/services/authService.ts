import type { AxiosResponse } from "axios";
import type {
  DemoSessionResponse,
  LoginRequest,
  LoginResponse,
  SignupRequest,
  SignupResponse,
} from "../../../types/contracts";
import api from "../../../utils/api";

export const signup = (data: SignupRequest): Promise<AxiosResponse<SignupResponse>> =>
  api.post<SignupResponse>("/auth/signup", data);

export const login = (data: LoginRequest): Promise<AxiosResponse<LoginResponse>> =>
  api.post<LoginResponse>("/auth/login", data);

export const startDemo = (): Promise<AxiosResponse<DemoSessionResponse>> =>
  api.post<DemoSessionResponse>("/auth/demo");
