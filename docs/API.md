# Community360 — REST API Contracts (v1)

All protected endpoints return JSON envelopes:

- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`

## Authentication & Session
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Database connectivity health check |
| `GET` | `/api/v1/public/societies` | Public | List active societies (or flats with `?societyId=`) for onboarding |
| `POST` | `/api/v1/auth/login` | Public | Email/mobile + password login (rate-limited, sets HttpOnly cookie) |
| `POST` | `/api/v1/auth/otp/send` | Public | Generate & persist 6-digit OTP (dev preview gated by env) |
| `POST` | `/api/v1/auth/otp/verify` | Public | Verify OTP with attempt limiting & issue session |
| `POST` | `/api/v1/auth/register` | Public | Resident onboarding request (creates `PENDING` membership + notifies admins) |
| `POST` | `/api/v1/auth/forgot-password` | Public | Issue SHA-256 hashed reset token (no user enumeration) |
| `POST` | `/api/v1/auth/reset-password` | Public | Reset password & revoke all active sessions |
| `POST` | `/api/v1/auth/logout` | Auth | Delete session record & clear cookie |
| `GET` | `/api/v1/auth/me` | Auth | Return active user, roles, permissions, and accessible societies |
| `POST` | `/api/v1/auth/switch-society` | Auth | Switch active society (strictly verified against memberships) |

## Admin (Society-Isolated + RBAC Enforced)
| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/admin/dashboard?range=` | `societies:read` | Real PostgreSQL KPIs, financial trend, tower occupancy, approvals, audit trail |
| `GET` | `/api/v1/admin/societies` | `societies:read` | List accessible societies |
| `POST` | `/api/v1/admin/societies` | `societies:manage` | Create society with default settings & Main Gate |
| `PATCH` | `/api/v1/admin/societies` | `societies:manage` | Activate / deactivate society |
| `GET/PATCH` | `/api/v1/admin/settings` | `societies:read` / `settings:write` | Society profile, billing defaults, masked bank/UPI, DPDP toggles |
| `GET/POST` | `/api/v1/admin/towers` | `flats:read` / `flats:write` | List/create towers with auto-generated floors |
| `GET/POST` | `/api/v1/admin/flats` | `flats:read` / `flats:write` | Search/filter/paginate or create flats |
| `GET/PATCH/DELETE` | `/api/v1/admin/flats/[id]` | `flats:read` / `write` / `delete` | Flat detail + ownership/tenant history, update, soft-delete |
| `GET/POST` | `/api/v1/admin/residents` | `residents:read` / `write` | Search/filter residents, CSV export (`?export=csv`), add owner/tenant |
| `GET/PATCH` | `/api/v1/admin/residents/[id]` | `residents:read_pii` / `write` | Resident PII detail, activate/deactivate |
| `PATCH` | `/api/v1/admin/residents/approvals/[membershipId]` | `residents:approve` | Approve/reject/suspend registration, update flat occupancy, notify & audit |
| `GET/POST` | `/api/v1/admin/roles` | `roles:read` / `write` | List roles & permissions; create custom society role |
| `PATCH` | `/api/v1/admin/roles/[id]` | `roles:write` | Edit custom role permissions |
| `POST` | `/api/v1/admin/roles/assign` | `roles:write` | Assign role to user in active society |

## Resident, Guard & Shared
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/resident/dashboard` | Auth | Flat, dues, receipts, notices, complaints, visitors |
| `GET/PATCH` | `/api/v1/resident/profile` | Auth | Personal profile, language (`en`/`hi`/`bn`), DPDP directory privacy toggles |
| `GET/POST/DELETE` | `/api/v1/resident/family` | Auth | Manage family members |
| `GET/POST` | `/api/v1/resident/documents` | Auth | Upload validated ID/lease docs (PDF/JPG/PNG/WebP ≤5MB) to private storage |
| `GET` | `/api/v1/guard/dashboard` | `visitors:read` | Live visitors inside, pending approvals, uncollected parcels |
| `GET/PATCH` | `/api/v1/notifications` | Auth | Fetch notifications & mark read |
| `GET` | `/api/v1/search?q=` | Auth | Permission-aware global search scoped to active society |
