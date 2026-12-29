# Security & Request Failure Handling Architecture

## 1. Request Failure Handling (`src/api/client.ts`)
- **HTTP 401 Unauthorized**: Clears stored session/token immediately, notifies the user via toast, and redirects to `/login?reason=expired`.
- **HTTP 403 Forbidden**: Displays clear role-permission refusal banner (`ErrorBanner`); zero data mutation occurs.
- **HTTP 404 Not Found**: Renders clean missing-resource banner with retry or back navigation.
- **HTTP 409 Conflict**:
  - Registration/Edit: displays duplicate error **inline beside the conflicting field** while preserving all typed form input.
  - Allocation: notifies that someone else changed/allocated the asset and triggers an immediate status refresh.
- **HTTP 500 Server Error**: User-friendly error banner with Retry action (never raw stack traces).
- **Timeout (408)**: Enforced via `AbortController` using `VITE_API_TIMEOUT_MS` (default `10s`).
- **Network Offline (0)**: Clear offline/unreachable server message with Retry.
- **Uncaught React Errors**: Caught by top-level `ErrorBoundary` with safe recovery to Dashboard.

## 2. Security Controls
- **Dual-Layer RBAC**: Hidden buttons/routes in React UI *and* strict role checks in the API service layer (`mockDb.ts` & Spring Security in production).
- **Employee Web Block**: Employee accounts are denied web sign-in and directed to the Android app.
- **Safe Redirects**: `?next=` return URLs validated as internal relative paths to prevent open redirects.
- **CSV Formula Injection Prevention (CWE-1236)**: Cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'`.
- **XSS Hardening**: Zero `dangerouslySetInnerHTML`; control characters sanitized; JSX auto-escapes content.
- **QR Privacy (AM-10)**: Encodes only stable non-sensitive asset ID (`AMS:ASSET:<id>:<tag>`), never PII.
- **No Secrets in Code**: API base URL and mode configured via `.env` (`VITE_*`).
