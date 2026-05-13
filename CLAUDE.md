# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Condominium System MVP** — A PWA for managing residential condominiums (propiedad horizontal). Phase 1 is a 100% frontend app with mock data; no backend required. Phase 2 adds a Node.js/Express + PostgreSQL backend.

## Planned Stack

| Layer | Technology |
|---|---|
| Framework | React 19 + TypeScript (strict) |
| Build | Vite |
| Styling | TailwindCSS 4 (mobile-first) |
| State | Zustand (userId in sessionStorage; full DB in localStorage) |
| Routing | React Router v6 |
| Forms | React Hook Form + Zod |
| Dates | date-fns |
| BPMN viewer | bpmn-js |
| PWA | vite-plugin-pwa + Workbox |

## Commands

Once the project is scaffolded with Vite:

```bash
npm run dev        # Start dev server
npm run build      # tsc -b && vite build
npm run lint       # ESLint
npm run preview    # Preview production build
```

## Architecture

### Mock Data Layer (Phase 1)

All persistence is client-side. The mock layer has three sub-layers:

1. **Seed data** — JSON files in `src/mocks/data/` (buildings, units, users, reservations, pqr_tickets, etc.)
2. **Repository** — `MockLocalRepository` wraps `localStorage`, providing typed snapshots and mutations
3. **Services** — Four service modules (`auth`, `core`, `reservations`, `pqr`) that simulate API calls with 200–500ms artificial delay via a `mockNetworkDelay` utility

When Phase 2 arrives, only the service imports change — the component and page code stays the same.

### Routing & Access Control

Routes live in `App.tsx`. The `/app/*` subtree is protected: if no `userId` in sessionStorage, redirect to `/login`.

| Path | Access |
|---|---|
| `/login` | Public |
| `/app/` | Dashboard (all roles) |
| `/app/core/*` | Admin only |
| `/app/admin/*` | Admin only |
| `/app/areas`, `/app/reservations/*`, `/app/pqr/*`, `/app/profile` | All roles |

`AppShellLayout` renders a role-aware sidebar based on `user.role` (`ADMIN` | `OWNER`).

### Domain Entities

Core types defined in `src/domain/types/mock-database.types.ts`:
- `User` (role: ADMIN | OWNER)
- `Building` (type: TOWER | BLOCK), `Unit` (type: APARTMENT | PARKING | STORAGE), `Ownership`
- `CommonArea` (operating hours per weekday, deposit), `Reservation`, `AreaBlock`
- `PqrTicket` (SLA tracking, rejection count ≤ 2), `PqrMessage` (USER_MESSAGE | SYSTEM_EVENT), `PqrAttachment` (base64), `PqrSurvey` (CSAT)

### Modules

1. **Core** — Buildings, Units, Users, Ownership links (Admin CRUD)
2. **Zonas Comunes** — Common area catalog, reservation calendar, deposit lifecycle, maintenance blocks
3. **PQR** — Support tickets with BPMN process visualization, SLA traffic-light dashboard, bidirectional chat + system events timeline, CSAT survey on close
4. **Comunicados** (Phase 3, deferred)
5. **Mantenimientos** (Phase 3, deferred)

## Naming Conventions

From `.cursor/rules/`:
- Files: `kebab-case` (e.g., `reservations-mock.service.ts`)
- Variables/methods: `camelCase`
- Classes/interfaces: `PascalCase`
- One responsibility per method/class; prefer composition over inheritance

## TypeScript Config

- Target: ES2023, path alias `@/*` → `./src/*`
- Strict mode, no unused variables or parameters

## Design Guidelines

Visual design decisions, component patterns (tables, cards, view switcher), color palette by state, icon conventions, and mock data rules are documented in [`DESIGN_GUIDELINES.md`](./DESIGN_GUIDELINES.md). **Always read it before creating or modifying UI components.**

## Business Rules

All validated business rules (per module and role) are documented in [`BUSINESS_RULES.md`](./BUSINESS_RULES.md). **Always read it before creating or modifying logic in any module. Rules defined there are contracts — do not override them without explicit user confirmation.**

## Documentation Structure

All project documentation lives in `docs/`. Key files:

| File | Purpose |
|------|---------|
| [`docs/INDEX.md`](./docs/INDEX.md) | Master index — start here |
| [`docs/architecture.md`](./docs/architecture.md) | Technical architecture, 3-layer pattern, routing |
| [`docs/modules/module-01-core.md`](./docs/modules/module-01-core.md) | Module 1: buildings, units, users, ownership |
| [`docs/modules/module-02-areas.md`](./docs/modules/module-02-areas.md) | Module 2: common areas, reservations, deposits |
| [`docs/modules/module-03-pqr.md`](./docs/modules/module-03-pqr.md) | Module 3: PQR tickets, SLA, BPMN flow |
| [`docs/phase2-backend-guide.md`](./docs/phase2-backend-guide.md) | Phase 2 migration guide (Node.js + PostgreSQL) |
| [`docs/changelog/CHANGELOG.md`](./docs/changelog/CHANGELOG.md) | Change history with full traceability |

## Documentation Sync

After completing any implementation task, activate the `doc-sync` skill (`.claude/skills/doc-sync/SKILL.md`) to identify which docs need updating. The rule: **if you changed business logic → update `BUSINESS_RULES.md`; if you changed UI patterns → update `DESIGN_GUIDELINES.md`; if you changed a module flow → update the corresponding `docs/modules/module-0X.md`. Always add an entry to `CHANGELOG.md`.**
