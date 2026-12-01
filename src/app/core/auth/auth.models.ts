export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: string;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}


export interface Role {
  id: string;
  name: string;
  permissions: string[];
  usersCount: number;
}

export interface ProblemDetails {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
  readonly errors?: Record<string, string[]>;
  readonly code?: string;
  readonly correlationId?: string;
  readonly traceId?: string;
  readonly extensions?: Readonly<Record<string, unknown>>;
}

export interface ApiError {
  readonly message: string;
  readonly field?: string;
  readonly code?: string;
}

export interface ApiErrorResponse {
  readonly message: string;
  readonly title?: string;
  readonly detail?: string;
  readonly status?: number;
  readonly code?: string;
  readonly correlationId?: string;
  readonly retryAfterSeconds?: number | null;
  readonly errors?: ApiError[];
  readonly extensions?: Readonly<Record<string, unknown>>;
}

export interface TokensResponse {
  readonly accessToken: string;
  readonly refreshToken: string;
}
