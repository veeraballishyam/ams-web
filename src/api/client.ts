import type { ApiErrorPayload, SimulatedFault } from '../types/ams';

export class ApiError extends Error implements ApiErrorPayload {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: Record<string, string>;
  public readonly timestamp: string;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiError';
    this.status = payload.status;
    this.code = payload.code;
    this.fieldErrors = payload.fieldErrors;
    this.timestamp = payload.timestamp ?? new Date().toISOString();
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isNetworkOrTimeout(): boolean {
    return this.status === 0 || this.status === 408 || this.code === 'NETWORK_OFFLINE' || this.code === 'TIMEOUT';
  }
}

export const API_CONFIG = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || 'http://localhost:8080/api/v1',
  useMock: (import.meta.env.VITE_USE_MOCK_API as string | undefined) !== 'false',
  timeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 10000) || 10000,
};

const TOKEN_STORAGE_KEY = 'ams_auth_token';

export function getStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (private browsing)
  }
}

// Global unauthorized listener so AuthContext reacts immediately to any 401
type UnauthorizedHandler = (reason: string) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function triggerUnauthorized(reason = 'Your session has expired. Please sign in again.'): void {
  setStoredToken(null);
  unauthorizedHandler?.(reason);
}

// Global simulated fault state (for QA & request-failure E2E testing)
let activeSimulatedFault: SimulatedFault = 'none';
let faultOneShot = false;
let faultListener: ((fault: SimulatedFault) => void) | null = null;

export function setSimulatedFault(fault: SimulatedFault, oneShot = false): void {
  activeSimulatedFault = fault;
  faultOneShot = oneShot;
  faultListener?.(fault);
}

export function getSimulatedFault(): SimulatedFault {
  return activeSimulatedFault;
}

export function registerFaultListener(listener: ((fault: SimulatedFault) => void) | null): void {
  faultListener = listener;
}

export function maybeThrowSimulatedFault(endpointLabel: string): void {
  if (activeSimulatedFault === 'none') return;
  const fault = activeSimulatedFault;
  if (faultOneShot) {
    activeSimulatedFault = 'none';
    faultOneShot = false;
    faultListener?.('none');
  }

  switch (fault) {
    case '401_UNAUTHORIZED':
      triggerUnauthorized('Simulated 401 Unauthorized — your authentication token expired or was rejected.');
      throw new ApiError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Your session expired or the token was invalid (HTTP 401). Please sign in again.',
      });
    case '403_FORBIDDEN':
      throw new ApiError({
        status: 403,
        code: 'FORBIDDEN',
        message: `Access denied (HTTP 403): your role is not permitted to perform "${endpointLabel}". No data was changed.`,
      });
    case '404_NOT_FOUND':
      throw new ApiError({
        status: 404,
        code: 'NOT_FOUND',
        message: `The requested resource could not be found (HTTP 404) while calling ${endpointLabel}.`,
      });
    case '409_CONFLICT':
      throw new ApiError({
        status: 409,
        code: 'CONFLICT',
        message: `Conflict detected (HTTP 409): another user modified this record while you were viewing it. Status has been refreshed.`,
      });
    case '500_SERVER_ERROR':
      throw new ApiError({
        status: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'The server encountered an unexpected error (HTTP 500). Please try again shortly.',
      });
    case 'TIMEOUT':
      throw new ApiError({
        status: 408,
        code: 'TIMEOUT',
        message: `Request timed out after ${API_CONFIG.timeoutMs / 1000}s while contacting the server. Check connectivity and retry.`,
      });
    case 'NETWORK_OFFLINE':
      throw new ApiError({
        status: 0,
        code: 'NETWORK_OFFLINE',
        message: 'Unable to reach the server. You appear to be offline or the API endpoint is unreachable.',
      });
  }
}

export function normalizeUnknownError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof DOMException && err.name === 'AbortError') {
    return new ApiError({
      status: 408,
      code: 'TIMEOUT',
      message: `Request timed out after ${API_CONFIG.timeoutMs / 1000}s. Please try again.`,
    });
  }
  if (err instanceof TypeError) {
    return new ApiError({
      status: 0,
      code: 'NETWORK_OFFLINE',
      message: 'Network error: unable to connect to the AMS API server. Please check your connection or API URL.',
    });
  }
  return new ApiError({
    status: 500,
    code: 'UNKNOWN_ERROR',
    message: err instanceof Error ? err.message : 'An unexpected error occurred.',
  });
}

/**
 * Shared HTTP client used when VITE_USE_MOCK_API=false (live Spring Boot backend).
 * Always attaches Bearer token, enforces timeout via AbortController, handles 401/403/404/409/500 cleanly.
 */
export async function httpRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  maybeThrowSimulatedFault(`${options.method ?? 'GET'} ${path}`);

  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  headers.set('Accept', 'application/json');

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);

  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    let body: unknown = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        body = await response.json();
      } catch {
        body = null;
      }
    } else {
      const text = await response.text();
      body = text ? { message: text } : null;
    }

    if (!response.ok) {
      const payload = (body && typeof body === 'object' ? body : {}) as Partial<ApiErrorPayload>;
      const apiErr = new ApiError({
        status: response.status,
        code: payload.code || `HTTP_${response.status}`,
        message: payload.message || getDefaultHttpMessage(response.status),
        fieldErrors: payload.fieldErrors,
        timestamp: payload.timestamp,
      });

      if (response.status === 401 && !path.includes('/auth/login')) {
        triggerUnauthorized(apiErr.message);
      }
      throw apiErr;
    }

    return body as T;
  } catch (err) {
    throw normalizeUnknownError(err);
  } finally {
    window.clearTimeout(timer);
  }
}

function getDefaultHttpMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Invalid request. Please check the highlighted fields and try again.';
    case 401:
      return 'Authentication required. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record was not found.';
    case 409:
      return 'Conflict: the record already exists or its status was changed by someone else.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    default:
      return status >= 500
        ? 'The server ran into an unexpected problem. Please try again later.'
        : `Request failed with status ${status}.`;
  }
}
