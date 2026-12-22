# Community360 — Apartment & Gated Community Management Platform

An original, production-oriented, full-stack residential apartment and gated community management platform built for **Indian housing societies, RWAs, and AOAs** (INR `₹`, `Asia/Kolkata` timezone, English default with `hi` / `bn` i18n scaffolding, and DPDP Act 2023 privacy-aligned controls).

## Key Features (Phase 1 Complete)

- **Multi-Society Architecture**: Strict `societyId` isolation across `Society → Tower → Floor → Flat → Owner / Tenant / Family / Vehicles`.
- **Granular RBAC**: 9 built-in roles (`SUPER_ADMIN`, `SOCIETY_ADMIN`, `PRESIDENT_SECRETARY`, `TREASURER_ACCOUNTANT`, `RESIDENT_OWNER`, `TENANT`, `SECURITY_GUARD`, `FACILITY_MANAGER`, `AUDITOR`), 40+ permissions, and custom society role creation.
- **Secure Authentication**: Email/password (`scrypt` + timing-safe comparison), Mobile OTP (hashed, attempt-limited), HttpOnly JWT sessions backed by PostgreSQL `Session` records, password reset with session revocation, and rate limiting.
- **Admin Console (`/admin/*`)**: Collapsible sidebar, society switcher, global search, notification bell, breadcrumbs, live Recharts analytics dashboard, society management, tower/flat hierarchy with ownership history, resident approval workflow, CSV export (formula-injection safe), custom roles, and settings.
- **Resident Portal (`/resident/*`)**: Mobile-first bottom navigation, dues/notices/receipts home, DPDP privacy toggles, family member management, and validated private document uploads.
- **Security Guard PWA (`/guard/*`)**: High-contrast, large-touch-target terminal with live inside/pending/parcel counters and connectivity indicator.
- **Full Database Schema**: Normalized `prisma/schema.prisma` modeling all 45+ platform entities across Phases 1–6.

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, TanStack Query, Zod, Sonner
- **Backend**: Next.js Route Handlers (REST `/api/v1/*`), Node.js, Prisma ORM 6, PostgreSQL
- **Testing**: Vitest

## Quick Start (Local Development)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Update `DATABASE_URL` and set a strong random `AUTH_SESSION_SECRET` (`openssl rand -base64 32`).

3. **Start PostgreSQL & run migrations + seed**
   ```bash
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```

4. **Run tests & typecheck**
   ```bash
   npm run typecheck
   npm test
   ```

5. **Start development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Development Seed Accounts

Password for all local dev seed accounts: **`Demo@12345`**

| Role | Email | Society |
|---|---|---|
| Super Admin | `superadmin@community360.in` | All Societies |
| Society Admin | `admin@greenwoodheights.in` | Greenwood Heights (Bengaluru) |
| President / Secretary | `president@greenwoodheights.in` | Greenwood Heights |
| Treasurer / Accountant | `treasurer@greenwoodheights.in` | Greenwood Heights |
| Resident Owner (A-101) | `resident@greenwoodheights.in` | Greenwood Heights |
| Tenant (A-202) | `tenant@greenwoodheights.in` | Greenwood Heights |
| Security Guard | `guard@greenwoodheights.in` | Greenwood Heights |
| Society Admin | `admin@shantiniketan.in` | Shantiniketan Residency (Kolkata) |

*(Pending onboarding requests pre-seeded for testing the approval queue: Priya Sharma — B-403, Rohan Verma — C-302.)*

## Documentation

- [API Contracts](docs/API.md)
- [External Integrations](docs/INTEGRATIONS.md)
- [Development Progress](docs/PROGRESS.md)
