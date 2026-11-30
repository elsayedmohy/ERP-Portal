export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Shape returned by `POST /auth/login` and `POST /auth/refresh`.
 * The backend uses `accessToken`, not `token`.
 */
export interface AuthResponse {
  readonly accessToken: string;
  readonly refreshToken: string;
  /** ISO-8601 date-time. */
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
  /** Business error code, e.g. `order_changed`. */
  readonly code?: string;
  readonly correlationId?: string;
  /** ASP.NET Core trace id (present on default ProblemDetails responses). */
  readonly traceId?: string;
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
}

export interface TokensResponse {
  readonly accessToken: string;
  readonly refreshToken: string;
}
