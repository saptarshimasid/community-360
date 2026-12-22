# Community360 — Development Progress Checklist

## Phase 1 — Foundation ✅
- [x] System architecture, ERD, folder structure, and RBAC matrix
- [x] Full normalized PostgreSQL schema (`prisma/schema.prisma`) covering all 45+ entities
- [x] Multi-society data isolation (`societyId` on all society-owned entities + server guard)
- [x] Authentication: Email/Password (scrypt), Mobile OTP (hashed, attempt-limited), Session cookies (HttpOnly JWT), Forgot/Reset Password
- [x] Granular RBAC: 9 system roles, 40+ permissions, custom role builder API & UI
- [x] Public portal (`/`, `/about`, `/features`, `/contact`, `/login`, `/register`, `/forgot-password`)
- [x] Admin Dashboard (`/admin/dashboard`) with real DB KPIs, date filters, Recharts charts, approvals, tower occupancy & audit feed
- [x] Multi-Society Management (`/admin/societies`)
- [x] Flats & Towers (`/admin/flats`) with ownership/tenant history & soft-delete
- [x] Resident Management (`/admin/residents`) with approval workflow, add owner/tenant, activate/deactivate, CSV export & privacy masking
- [x] Roles & RBAC UI (`/admin/roles`) and Society Settings (`/admin/settings`)
- [x] Resident Portal (`/resident/dashboard`, `/resident/profile` with family CRUD, privacy toggles, doc upload) + mobile bottom nav
- [x] Guard Gate PWA shell & dashboard (`/guard/dashboard`) with large touch targets & online/offline status badge
- [x] PWA manifest & SVG app icon
- [x] Unit test suite (`tests/unit/security.test.ts`)
- [x] PostgreSQL migration, seed script execution, and live verification (pending final run)

## Phase 2 — Core Society Operations (Next)
- [ ] Visitor invitations (QR + 6-digit access code)
- [ ] Guard check-in / check-out + resident notifications
- [ ] Delivery & parcel OTP tracking
- [ ] Domestic help attendance & vehicle/parking logs
- [ ] Notices/announcements CRUD + read receipts + offline guard queue

## Phase 3 — Finance
- [ ] Maintenance billing rules & bulk monthly invoice runs
- [ ] PDF invoices/receipts
- [ ] Razorpay/Cashfree webhook-verified payments
- [ ] Offline payment approval workflow
- [ ] Double-entry ledger, cashbook, bankbook, expenses & financial reports

## Phase 4 — Community
- [ ] Help desk tickets & SLA analytics
- [ ] Amenity booking calendar with overlap prevention
- [ ] Polls, surveys, elections & meetings/minutes
- [ ] Community group discussions with moderation

## Phase 5 — Operations
- [ ] Staff shifts/attendance/salary
- [ ] Vendors, assets, AMC reminders, inventory stock ledger
- [ ] Document repository with versioning & Emergency SOS workflow

## Phase 6 — Production Readiness
- [ ] Security audit, Redis rate limiting, Playwright E2E suite, CI/CD, deployment & backup runbooks
