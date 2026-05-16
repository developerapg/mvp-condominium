# Arquitectura General — MVP Condominium

## Propósito

Este documento describe la arquitectura técnica del sistema de gestión de condominios (Propiedad Horizontal). El sistema opera como una **aplicación React con persistencia en Supabase (PostgreSQL)** desde el lado del cliente, sin backend intermedio.

---

## Stack Tecnológico

| Capa | Tecnología | Propósito |
|------|-----------|----------|
| **Framework** | React 19 + TypeScript (strict) | UI moderna, type-safe |
| **Build** | Vite 6 | Bundler rápido, HMR |
| **Styling** | TailwindCSS 4 (`@import "tailwindcss"`) | Utility-first, responsive |
| **State Management** | Zustand | `user: SafeUser` en memoria; sesión gestionada por Supabase Auth |
| **Enrutamiento** | React Router v7 | Nested routes, lazy loading |
| **Formularios** | React Hook Form + Zod | Validación estricta client-side |
| **Fechas** | date-fns (`es` locale) | Manipulación segura de fechas |
| **Base de datos** | Supabase (PostgreSQL 15) | Persistencia real con RLS |
| **Autenticación** | Supabase Auth | Email/password, sesión persistida |
| **Realtime** | Supabase Realtime (WebSocket) | Chat PQR en tiempo real |
| **PWA** | vite-plugin-pwa + Workbox | Offline support |

---

## Arquitectura de Tres Capas

```
┌─────────────────────────────────────┐
│  Pages & Components (React)         │  UI, formularios, estado local
│  /pages, /components                │
├─────────────────────────────────────┤
│  Services (lógica de negocio)       │  Async, validaciones, transiciones
│  /services/*.service.ts             │  de estado, reglas de negocio
├─────────────────────────────────────┤
│  Supabase Client                    │  SDK tipado, RLS enforced en server
│  /lib/supabase.ts                   │
├─────────────────────────────────────┤
│  Supabase (PostgreSQL + Auth)       │  Persistencia, RLS, RPCs, Realtime
│  tablas, funciones, triggers        │
└─────────────────────────────────────┘
```

La separación de capas garantiza que los componentes nunca llaman directamente al cliente Supabase — siempre pasan por los servicios. Esto mantiene la lógica de negocio centralizada y facilita testing.

---

## Capa de Servicios

**Ubicación:** `src/services/`

| Módulo | Responsabilidad |
|---|---|
| `auth.service.ts` | Login, registro, logout, restauración de sesión |
| `core.service.ts` | Buildings, units, users, ownerships, activación de usuarios; `getOwnershipsByUser(userId)` para ownerships filtradas por propietario |
| `reservations.service.ts` | Áreas comunes, reservaciones, bloqueos, validación de 11 restricciones |
| `pqr.service.ts` | Tickets PQR, mensajes, transiciones de estado, encuestas CSAT |

Todas las funciones retornan `Promise<T>` y propagan errores mapeados a mensajes en español mediante `mapSupabaseError()` y `mapAuthError()` en `src/lib/supabase-errors.ts`.

---

## Capa de Infraestructura

**Ubicación:** `src/lib/`

| Archivo | Propósito |
|---|---|
| `supabase.ts` | Cliente Supabase tipado singleton (`createClient`) |
| `supabase-errors.ts` | Mapeador de errores Postgres/Auth → mensajes en español |

---

## Gestión de Estado

### Global (Zustand)

**Ubicación:** `src/stores/auth-store.ts`

```typescript
interface AuthState {
  user: SafeUser | null   // perfil completo del usuario autenticado
  setUser: (u: SafeUser) => void
  clearUser: () => void
}
```

El objeto `user` incluye `role` (`ADMIN`/`OWNER`), usado por los route guards en `App.tsx`. Zustand no persiste la sesión — Supabase Auth la gestiona en `localStorage` bajo la clave `condominium_session`.

**Ubicación:** `src/stores/toast-store.ts`

Sistema de notificaciones no intrusivas. `addToast({ type, message })` agrega un toast que se auto-cierra en 4.5s. Renderizado en `AppShellLayout` via `ToastContainer`.

### Local (useState)

Cada página maneja su propio estado de datos, loading, errores y UI (modales, filtros). No hay prop-drilling — cada página es responsable de sus datos.

---

## Rutas y Control de Acceso

**Ubicación:** `src/App.tsx`

### Inicialización de sesión

Al montar `App`, se llama a `getSessionUser()` para restaurar la sesión existente de Supabase. La llamada usa `.catch().finally()` para garantizar que `setBooting(false)` siempre se ejecute, incluso si Supabase no responde. Un listener `onAuthStateChange` sincroniza el store cuando la sesión cambia (TOKEN_REFRESHED, SIGNED_OUT).

**Patrón de fetch en páginas:** todos los `useEffect` de carga de datos usan `try/catch/finally` con `setLoading(false)` en el bloque `finally`. Los efectos con `void (async () => {...})()` incluyen una `cancelled` flag para evitar actualizaciones de estado en componentes desmontados.

### Guards

```typescript
// ProtectedRoute — requiere usuario autenticado
const user = useAuthStore((s) => s.user)
if (!user) return <Navigate to="/login" />

// AdminRoute — requiere rol ADMIN
const user = useAuthStore((s) => s.user)
if (user?.role !== 'ADMIN') return <Navigate to="/app" />

// OwnerRoute — redirige admin al dashboard
const user = useAuthStore((s) => s.user)
if (user?.role === 'ADMIN') return <Navigate to="/app" />
```

### Tabla de rutas

| Path | Guard | Acceso |
|---|---|---|
| `/login` | — | Público |
| `/register` | — | Público |
| `/app/` | ProtectedRoute | Dashboard (todos los roles) |
| `/app/core/*` | AdminRoute | Solo ADMIN |
| `/app/admin/*` | AdminRoute | Solo ADMIN |
| `/app/areas` | OwnerRoute | Solo OWNER |
| `/app/reservations/*` | OwnerRoute | Solo OWNER |
| `/app/pqr/*` | OwnerRoute | Solo OWNER |

---

## Dominio Types

**Ubicación:** `src/domain/types/domain.types.ts`

Tipos TypeScript que mapean directamente al esquema de Supabase. Las interfaces clave:

- `User` — incluye `auth_id?: string`; sin `password_plain` (las credenciales las gestiona Supabase Auth)
- `Reservation` — incluye `reference_number?: string` (generado por trigger)
- `PqrTicket` — incluye `reference_number?: string` (generado por trigger)
- `PqrMessage` — `sender_id: string | null` (null para mensajes de sistema)
- `PqrAttachment` — `storage_path: string` (reemplaza `data_base64`)

---

## Flujo de Datos

### Lectura

```
Component
   ↓ useEffect → service.get*()
Service
   ↓ supabase.from('table').select('*')
Supabase (RLS verifica permisos)
   ↓ retorna filas autorizadas
setState → re-render
```

### Escritura

```
Component (onClick/onSubmit)
   ↓ service.create/update/delete()
Service (valida reglas de negocio)
   ↓ supabase.from('table').insert/update/delete()
Supabase (RLS verifica, ejecuta)
   ↓ retorna registro afectado
setState → refetch o actualización optimista
```

### Realtime (solo PQR chat)

```
pqr-detail-page monta
   ↓ supabase.channel('pqr_messages:{ticketId}')
      .on('postgres_changes', INSERT, filter)
      .subscribe()
Supabase Realtime (WebSocket)
   ↓ nuevo INSERT en pqr_messages → evento push
setMessages(prev => [...prev, payload.new])
   ↓ cleanup: supabase.removeChannel(channel)
```

---

## Módulos Implementados

### ✅ Módulo 1: Gestión Core

- CRUD de torres/bloques y unidades
- Flujo de aprobación: PENDING → ACTIVE con asignación de unidades
- Gestión de Ownership (OWNER / TENANT / RESIDENT por unidad)

### ✅ Módulo 2: Zonas Comunes y Reservas

- Catálogo de zonas con configuración granular
- Calendario con slots de 30 minutos
- 11 validaciones de restricciones (límites, horarios, bloqueos, capacidad)
- Flujo de depósito y aprobación
- Panel admin: aprobar/rechazar, crear bloqueos, configurar áreas

### ✅ Módulo 3: PQR

- Radicación de tickets con categorías y SLA
- Máquina de estados con máximo 2 rechazos → FORCE_CLOSED
- Chat bidireccional con eventos de sistema
- Dashboard SLA para admin
- CSAT survey al cerrar
- Realtime subscriptions en el chat

### ⏳ Módulo 4: Comunicados (Phase 3, deferred)

### ⏳ Módulo 5: Mantenimientos (Phase 3, deferred)

---

## Seguridad

La seguridad está enforced en el servidor mediante Row Level Security (RLS) de PostgreSQL. Detalles completos en [docs/database.md §7 Row Level Security](./database.md#7-row-level-security).

- Un OWNER no puede leer datos de otros usuarios, independientemente de qué query envíe desde el cliente
- La clave `anon` de Supabase (expuesta en el frontend) solo puede operar dentro de los permisos definidos por RLS
- La clave `service_role` nunca va al frontend

---

## Convenciones

### Nombres

| Tipo | Convención | Ejemplo |
|------|-----------|---------|
| Archivos | kebab-case | `reservation-status-badge.tsx` |
| Variables/funciones | camelCase | `handleSubmit()`, `userId` |
| Tipos/Interfaces | PascalCase | `User`, `CommonArea` |
| IDs (nuevos registros) | UUID generado por Postgres | `550e8400-e29b-41d4-a716...` |
| Reference numbers | `{PREFIX}-{YYYY}-{NNN}` | `PQR-2026-001`, `RES-2026-0042` |
| Constantes | UPPER_SNAKE_CASE | `DAY_KEYS` |

### Patrones React

- `useState` para estado local (formularios, UI, datos de página)
- `useCallback` + `useEffect` para carga inicial de datos
- React Hook Form + Zod para validación de formularios
- Zustand solo para estado global (`user`, `toasts`)
- Errores de servidor: inline en el formulario o página (no `alert()`)
- Loading: `PageSkeleton` (carga inicial) o spinner inline en botón (mutaciones)

### TypeScript

- **strict: true** en `tsconfig.json`
- **No `any`** — usar `unknown` o tipos concretos
- **Type imports**: `import type { User } from '@/...'`
- Los tipos de dominio en `src/domain/types/domain.types.ts` mapean 1:1 al esquema de Supabase

---

## Archivos Clave

| Ruta | Propósito |
|------|----------|
| `src/App.tsx` | Rutas, guards, inicialización de sesión |
| `src/layouts/app-shell-layout.tsx` | Layout principal, sidebar, ToastContainer |
| `src/stores/auth-store.ts` | Estado global del usuario autenticado |
| `src/stores/toast-store.ts` | Sistema de notificaciones |
| `src/lib/supabase.ts` | Cliente Supabase singleton |
| `src/lib/supabase-errors.ts` | Mapeador de errores Postgres → español |
| `src/services/` | Lógica de negocio y acceso a datos |
| `src/domain/types/domain.types.ts` | Tipos TypeScript del dominio |
| `src/pages/` | Páginas por módulo |
| `src/components/` | Componentes reutilizables |
| `supabase/migrations/` | Scripts SQL del esquema |
| `supabase/seed/` | Datos iniciales |
| `docs/database.md` | Documentación completa del esquema |

---

## Desarrollo Local

### Setup

```bash
git clone <repo>
cd mvp-condominium
npm install
# Configurar .env.local con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
# Ver supabase/SETUP.md para instrucciones completas
npm run dev
```

### Credenciales

| Email | Contraseña | Rol |
|-------|-----------|-----|
| admin@condominio.com | admin123 | ADMIN |

Los usuarios OWNER se crean mediante el flujo de registro en la app.

### Comandos

```bash
npm run dev       # Dev server con HMR
npm run build     # tsc -b && vite build
npm run lint      # ESLint
npm run preview   # Previsualizar build
```

---

## Versión

**Versión**: 2.0 (Supabase)  
**Fecha**: 2026-05-13  
**Phase**: 1.5 — Frontend con persistencia Supabase (client-side only)
