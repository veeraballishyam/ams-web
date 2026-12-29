# AssetFlow AMS — React Frontend (Suhas + Shyam)

Complete React + TypeScript + Vite web application implementing both **Suhas's** core inventory & reporting screens and **Shyam's** asset lifecycle, approval workflows, Lost & Found console, request failure handling, security controls, and end-to-end tests.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

### Synthetic Demo Accounts (Built-in Mock API)

| Role | Email | Password | Portal Access |
|---|---|---|---|
| **Administrator** | `admin@ams.demo` | `Admin@123` | Register/Edit assets, Categories & Locations, Dashboard, Reports |
| **IT Coordinator** | `coordinator@ams.demo` | `Coord@123` | Allocations, Returns, Transfers, Maintenance, Disposal requests, Lost & Found |
| **Approver / Manager** | `approver@ams.demo` | `Approve@123` | Approve/Reject transfer & disposal requests with comments |
| **Employee** | `employee@ams.demo` | `Emp@123` | Intentionally blocked on web (directed to AMS Android app) |

## Connecting to the Live Spring Boot API

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Update:
   ```env
   VITE_USE_MOCK_API=false
   VITE_API_BASE_URL=http://localhost:8080/api/v1
   VITE_API_TIMEOUT_MS=10000
   ```
3. Ensure HTTPS is used for both frontend and API when deployed.

No code changes are needed — `src/api/amsService.ts` routes cleanly to `src/api/client.ts`.

## Running Tests & Production Build

```bash
# Run Vitest + React Testing Library automated suite
npm test

# Type-check TypeScript
npm run typecheck

# Build production bundle
npm run build

# Preview production build locally
npm run preview
```

## Deployment Notes (SPA Refresh Safety)

- **Vercel**: `vercel.json` rewrites all routes to `/index.html`.
- **Netlify**: `public/_redirects` sends `/* /index.html 200`.
Refreshing deep routes like `/assets/ast-1` or `/approvals` will never return a 404.

## Documentation

- [docs/E2E_TEST_CASES.md](./docs/E2E_TEST_CASES.md) — Numbered end-to-end manual test cases matching the AMS specification.
- [docs/SECURITY_AND_ERROR_HANDLING.md](./docs/SECURITY_AND_ERROR_HANDLING.md) — Security hardening and HTTP fault recovery guide.
