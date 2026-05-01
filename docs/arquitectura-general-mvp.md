# Arquitectura General — MVP Condominium

## Propósito

Este documento describe la arquitectura de alto nivel del MVP de Gestión de Condominios (Propiedad Horizontal). El sistema está diseñado como una **aplicación 100% frontend con mock data en Phase 1**, evolucionar a un backend real en Phase 2.

---

## Stack Tecnológico

| Capa | Tecnología | Propósito |
|------|-----------|----------|
| **Framework** | React 19 + TypeScript (strict) | UI moderna, type-safe |
| **Build** | Vite 6 | Bundler rápido, HMR |
| **Styling** | TailwindCSS 4 (`@import "tailwindcss"`) | Utility-first, responsive |
| **State Management** | Zustand | userId en sessionStorage |
| **Enrutamiento** | React Router v7 | Nested routes, lazy loading |
| **Formularios** | React Hook Form + Zod | Validación stricta |
| **Fechas** | date-fns (`es` locale) | Manipulación segura de datas |
| **Persistencia** | localStorage | Base de datos mock |
| **PWA** | vite-plugin-pwa + Workbox | Offline support (Phase 2) |

---

## Arquitectura de Tres Capas

```
┌─────────────────────────────────────┐
│  Pages & Components (React)         │  UI, formularios, estado local
│  /pages, /components                │
├─────────────────────────────────────┤
│  Services (API Simulation)          │  Lógica de negocio, 200-500ms delay
│  /services                          │
├─────────────────────────────────────┤
│  MockLocalRepository (localStorage) │  Persistencia, snapshot, mutations
│  /mocks/mock-local-repository.ts    │
├─────────────────────────────────────┤
│  Seed Data (JSON)                   │  Datos iniciales por módulo
│  /mocks/data/*.json                 │
└─────────────────────────────────────┘
```

### Capa 1: Seed Data (JSON)

**Ubicación:** `src/mocks/data/`

Archivos de inicialización:
- `buildings.json` — torres y bloques
- `units.json` — apartamentos, parqueaderos, trasteros
- `users.json` — admin, propietarios, arrendatarios
- `ownerships.json` — relación unit ↔ user
- `common-areas.json` — zonas, horarios, depósitos
- `reservations.json` — historial de reservas
- `area-blocks.json` — bloqueos por mantenimiento
- `pqr-tickets.json` — tickets de soporte (Phase 2)

**Carga inicial:**
```typescript
// En MockLocalRepository constructor:
Object.entries(seedData).forEach(([key, value]) => {
  localStorage.setItem(key, JSON.stringify(value))
})
```

### Capa 2: MockLocalRepository

**Ubicación:** `src/mocks/mock-local-repository.ts`

Patrón singleton que:
1. Carga seed data en localStorage al iniciar
2. Proporciona `snapshot()` para lecturas
3. Proporciona `update<K>()` para mutaciones
4. Proporciona `reset()` para reiniciar todo

```typescript
const db = new MockLocalRepository()
const snapshot = db.snapshot()  // { users: [...], buildings: [...] }
db.updateReservations(updated)  // muta + persiste
db.reset()                      // limpia localStorage + recarga seed
```

**Ventaja**: UI desacoplada de detalles de persistencia.

### Capa 3: Services

**Ubicación:** `src/services/`

Módulos por dominio:
- `auth.service.ts` — login, register, logout
- `core.service.ts` — buildings, units, users, ownerships
- `reservations.service.ts` — áreas, reservas, bloqueos
- `pqr.service.ts` — tickets, mensajes (Phase 2)

**Pattern:**
```typescript
export async function getUsers(): Promise<User[]> {
  await mockNetworkDelay(200, 500)  // simula latencia
  const snapshot = db.snapshot()
  return snapshot.users
}

export async function createReservation(data): Promise<Reservation> {
  await mockNetworkDelay(300)
  const id = `res_${Date.now()}`
  const reservation: Reservation = { id, ...data, status: 'PENDING_APPROVAL' }
  db.updateReservations([...snapshot.reservations, reservation])
  return reservation
}
```

Todas las funciones:
- Retornan `Promise<T>`
- Incluyen `mockNetworkDelay()` (200-500ms)
- Escriben al repo antes de retornar
- Nunca lanzan excepciones (manejo client-side)

### Capa 4: Pages & Components

**Ubicación:** `src/pages/`, `src/components/`

Estructura:
```
pages/
├── login-page.tsx
├── register-page.tsx
├── dashboard-page.tsx
├── core/
│   ├── buildings-page.tsx
│   ├── units-page.tsx
│   ├── users-page.tsx
│   └── unit-detail-page.tsx
├── areas/
│   └── areas-page.tsx
├── reservations/
│   ├── new-reservation-page.tsx
│   └── my-reservations-page.tsx
├── admin/
│   ├── reservation-queue-page.tsx
│   └── common-areas-admin-page.tsx
└── profile/
    └── profile-page.tsx (Phase 2)

components/
├── ui/
│   ├── modal.tsx
│   └── reservation-status-badge.tsx
└── (otros reutilizables)
```

**Patterns:**
- `useState` para estado local (formularios, UI)
- `useCallback` para memos de funciones
- `useEffect` para efectos (load en mount)
- React Hook Form + Zod para validación
- No Redux — Zustand para `userId` solo

---

## Flujo de Datos

### Lectura

```
Component
   ↓ useEffect
Service (async)
   ↓ await mockNetworkDelay()
MockLocalRepository.snapshot()
   ↓ leer localStorage
Retorna → setState
```

### Escritura

```
Component (onClick)
   ↓ Service.create/update()
MockLocalRepository.update<K>()
   ↓ localStorage.setItem()
   ↓ re-calcula snapshot()
Retorna → setState + refetch
```

**No hay caché explícito**: Cada lectura va a localStorage (fast). Phase 2 agrega Redis + caché.

---

## Gestión de Estado

### Global (Zustand)

**Ubicación:** `src/stores/auth-store.ts`

```typescript
export const useAuthStore = create<AuthStore>((set) => ({
  userId: sessionStorage.getItem('userId') ?? null,
  setUserId: (id: string) => {
    sessionStorage.setItem('userId', id)
    set({ userId: id })
  },
  clearUserId: () => {
    sessionStorage.removeItem('userId')
    set({ userId: null })
  },
}))
```

**¿Por qué sessionStorage?**
- Persiste durante la sesión (reload mantiene login)
- Se limpia al cerrar el navegador (seguridad)
- No expone en localStorage (menos riesgoso)

### Local (useState)

Cada página maneja su propio estado:
- Datos cargados (users, reservations, etc.)
- Loading/error
- Modales abiertos/cerrados
- Inputs de formulario

**No prop-drilling**: Cada página es responsable.

---

## Rutas y Control de Acceso

**Ubicación:** `src/App.tsx`

### Rutas Públicas

```
/login        LoginPage
/register     RegisterPage (Phase 1)
```

### Rutas Protegidas

```
/app/*        ProtectedRoute
  /           DashboardPage
  /core/*     (admin only, AppShellLayout restringe nav)
  /areas      OwnerRoute
  /reservations/*  OwnerRoute
  /pqr/*      OwnerRoute
  /admin/*    AdminRoute
  /profile    OwnerRoute (Phase 2)
```

### Guards

```typescript
function ProtectedRoute({ children }) {
  const userId = useAuthStore((s) => s.userId)
  if (!userId) return <Navigate to="/login" />
  return <>{children}</>
}

function AdminRoute({ children }) {
  const userId = useAuthStore((s) => s.userId)
  const user = db.snapshot().users.find((u) => u.id === userId)
  if (user?.role !== 'ADMIN') return <Navigate to="/app" />
  return <>{children}</>
}

function OwnerRoute({ children }) {
  const user = db.snapshot().users.find((u) => u.id === userId)
  if (user?.role === 'ADMIN') return <Navigate to="/app" />
  return <>{children}</>
}
```

### Layout

**`AppShellLayout`** — Sidebar diferenciado por rol

- **ADMIN**: ve Gestión Core, Reservaciones, Administrar zonas, PQR admin
- **OWNER**: ve Áreas disponibles, Mis reservas, Nueva reserva, PQR propietario, Perfil

Sidebar **colapsable**:
- Expandido: 240px, texto + iconos
- Colapsado: 80px, solo iconos
- Transición suave

---

## Domain Types

**Ubicación:** `src/domain/types/mock-database.types.ts`

```typescript
export type UserRole = 'ADMIN' | 'OWNER'
export type UserStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED'
export type RelationshipType = 'OWNER' | 'TENANT' | 'RESIDENT'

export interface User {
  id: string
  email: string
  name: string
  role: UserRole
  status: UserStatus
  password_plain: string  // ⚠️ SOLO MOCK
  phone?: string
  document_number?: string
  self_declared_type?: RelationshipType
  reason?: string  // para solicitudes
  created_at: string
}

export interface Building {
  id: string
  name: string
  type: 'TOWER' | 'BLOCK'
  created_at: string
}

export interface Unit {
  id: string
  building_id: string
  identifier: string  // "101", "P-01"
  full_name: string   // "Torre 1 - Apto 101"
  type: 'APARTMENT' | 'PARKING' | 'STORAGE'
  area_m2?: number
  coefficient?: number
  created_at: string
}

export interface Ownership {
  id: string
  unit_id: string
  user_id: string
  relationship_type: RelationshipType  // el rol por unidad
  start_date: string
  end_date: string | null
  status: 'ACTIVE' | 'INACTIVE'
}

export interface CommonArea {
  id: string
  name: string
  capacity: number
  deposit_required: number
  max_reservations_per_unit_monthly: number
  cleanup_time_minutes: number
  operating_hours: Record<DayOfWeek, "CLOSED" | string>
  status: 'ACTIVE' | 'MAINTENANCE'
  created_at: string
}

export interface Reservation {
  id: string
  area_id: string
  unit_id: string
  user_id: string
  start_datetime: string
  end_datetime: string
  status: ReservationStatus
  requested_at: string
  approved_by?: string
  rejected_reason?: string
}

// ... más tipos
```

---

## Módulos Implementados

### ✅ Módulo 1: Gestión Core (Buildings, Units, Users)

- CRUD de torres/bloques
- CRUD de unidades (apartamentos, parqueaderos, trasteros)
- Listado de usuarios (activos, pendientes)
- Flujo de aprobación con asignación de unidades
- Validaciones por TypeScript + Zod

**Docs:** `docs/modulo1-gestion-core.md`

### ✅ Módulo 2: Zonas Comunes y Reservas

- Catálogo de zonas (propietarios)
- Crear reserva con calendario de 30 minutos
- Panel de horarios disponibles/ocupados
- Flujo PENDING_DEPOSIT → PENDING_APPROVAL → APPROVED
- Auto-aprobación si depósito = 0
- Admin: aprobar/rechazar, crear bloqueos, toggle status
- Cancelación con validación 24h

**Docs:** `docs/modulo2-gestion-zonas-comunes-reservas.md`

### ⏳ Módulo 3: PQR (Phase 2)

- Radican soporte (usuario)
- Bidireccional chat + system events timeline
- SLA traffic light dashboard (admin)
- BPMN viewer (bpmn-js)
- Rejection protocol (máx 2 rechazos → force close)
- CSAT survey al cerrar

### ⏳ Módulo 4: Comunicados (Phase 3)

- Broadcast messages
- Historial

### ⏳ Módulo 5: Mantenimientos (Phase 3)

- Planificación
- Solicitudes de turno

---

## Convenciones

### Nombres

| Tipo | Convención | Ejemplo |
|------|-----------|---------|
| Archivos | kebab-case | `reservation-status-badge.tsx` |
| Variables/funciones | camelCase | `handleSubmit()`, `userId` |
| Tipos/Interfaces | PascalCase | `User`, `CommonArea` |
| IDs generados | `{prefix}_{timestamp}` | `res_1702500000000` |
| Constantes | UPPER_SNAKE_CASE | `DAY_KEYS`, `CLEANUP_MINUTES` |

### Patrones React

- **Custom hooks**: `use*` prefix
- **Componentes puros**: props, no useState globales
- **Renderizado condicional**: `{condition && <Component />}`
- **Listas**: siempre `key` estable (nunca index)
- **Estilos**: Tailwind inline (no CSS modules)

### TypeScript

- **strict: true** en `tsconfig.json`
- **No `any`** — usar `unknown` o tipos concretos
- **Inferencia de tipos**: dejar que TS infiera cuando sea obvio
- **Type imports**: `import type { User } from '@/...'`

---

## Base de Datos Mock (localStorage)

### Estructura

```json
{
  "buildings": [{...}],
  "units": [{...}],
  "users": [{...}],
  "ownerships": [{...}],
  "common_areas": [{...}],
  "reservations": [{...}],
  "area_blocks": [{...}]
}
```

### Inicialización

Al abrir la app:
1. MockLocalRepository checks localStorage
2. Si vacío, carga seedData (JSON imports)
3. Si existe, usa lo que hay

### Reset

Botón "Reiniciar data de prueba" (admin):
```typescript
db.reset()  // limpia localStorage, recarga seed
clearUserId()
navigate('/login')
```

---

## Seguridad (Importante)

### Fase 1 (Mock) — Consideraciones

⚠️ **NO es producción**. Para demostración únicamente.

- **Contraseña en localStorage**: Obvio que es inseguro. Mock only.
- **Tokens en sessionStorage**: Fake. Phase 2 usa JWT httpOnly cookies.
- **HTTPS obligatorio**: Phase 2 lo requiere.
- **CORS**: Phase 2 configura headers.
- **Input sanitization**: Zod valida tipos; React escapa auto.

### Fase 2 (Backend Real)

- JWT en httpOnly cookies
- BCRYPT para hashing
- HTTPS obligatorio
- Rate limiting
- CSRF tokens
- SQL parameterized queries (Prisma)

---

## Desarrollo Local

### Setup

```bash
git clone <repo>
cd mvp-condominium
npm install
npm run dev
```

Abre http://localhost:5173

### Credenciales de Demo

| Email | Contraseña | Rol | Acceso |
|-------|-----------|-----|--------|
| admin@condominio.com | admin123 | ADMIN | Core, admin/*, pqr admin |
| juan.perez@email.com | owner123 | OWNER | areas, reservations, pqr owner |

### Comandos

```bash
npm run dev       # Dev server con HMR
npm run build     # tsc -b && vite build
npm run lint      # ESLint
npm run preview   # Previsualizar build
```

---

## Roadmap Phase 2

- [ ] Backend Node.js/Express + PostgreSQL
- [ ] Migración de servicios (REST / GraphQL)
- [ ] Pasarela de pago integrada
- [ ] Email notifications
- [ ] Sistema de permisos granular (roles + permissions)
- [ ] Auditoría de cambios
- [ ] Reportes avanzados
- [ ] PWA offline support mejorado

---

## Archivos Clave

| Ruta | Propósito |
|------|----------|
| `src/App.tsx` | Rutas principales + guards |
| `src/layouts/app-shell-layout.tsx` | Sidebar + layout |
| `src/stores/auth-store.ts` | Estado global (userId) |
| `src/mocks/mock-local-repository.ts` | Persistencia |
| `src/services/` | API simulation |
| `src/domain/types/` | Domain types TypeScript |
| `src/pages/` | Páginas por módulo |
| `src/components/` | Componentes reutilizables |
| `docs/` | Especificaciones |

---

## Autor & Versión

**Versión**: 1.0  
**Fecha**: 2026-04-25  
**MVP Condominium**  
**Phase**: 1 (Frontend Mock)

---

## Notas Finales

Este MVP demuestra el flujo completo de una solución web para gestión de condominios. La arquitectura está diseñada para **transicionarse fácilmente a un backend real** sin cambios en la capa de presentación.

El code es limpio, type-safe, y prioriza **experiencia de usuario** sobre complejidad innecesaria.
