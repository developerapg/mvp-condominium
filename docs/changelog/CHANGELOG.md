# CHANGELOG — Condominium System MVP

Trazabilidad de cambios por sprint. Cada entrada referencia la regla o sección del doc afectado y documenta el motivo de la decisión.

Formato de cada entrada: **[TIPO]** descripción. _Motivo._ → `doc afectado`

Tipos: `ADDED` · `CHANGED` · `FIXED` · `REMOVED` · `DECISION`

---

## [Sprint 11] 2026-05-16 — Dashboard: contadores en tiempo real

### Dashboard · Vista Admin y Owner
- **[CHANGED]** `dashboard-page.tsx`: los contadores dejan de ser placeholders estáticos (`—`) y pasan a mostrar datos reales obtenidos de Supabase. Fetches paralelos con `Promise.allSettled`; fallos individuales muestran `—` en esa tarjeta sin afectar las demás.  
  _Motivo: cerrar deuda técnica registrada en Sprint 5-6; los servicios ya estaban implementados pero el dashboard no los consumía._
- **[ADDED]** `getOwnershipsByUser(userId)` en `core.service.ts`: consulta de ownerships filtrada en base de datos por `user_id`. Evita traer datos de otros propietarios que `getOwnerships()` retornaría sin filtrar.  
  _Motivo: la vista owner necesita únicamente sus propias unidades; traer todas las ownerships expone datos ajenos innecesariamente._  
  → [docs/architecture.md §Capa de Servicios](../architecture.md#capa-de-servicios)
- **[ADDED]** Skeleton inline con `animate-pulse` en el dashboard durante la carga inicial. El número de placeholders coincide con la cantidad real de tarjetas (6 admin / 3 owner) para evitar saltos de layout.  
  → [DESIGN_GUIDELINES.md §12](../../DESIGN_GUIDELINES.md#12-estados-de-carga--skeletons)

### Derivaciones de contadores (admin)
| Tarjeta | Derivación |
|---|---|
| Torres / Bloques | `buildings.length` / subtítulo `units.length` |
| Usuarios registrados | `users.length` / subtítulo `users[status=PENDING].length` |
| Reservas pendientes | `reservations[PENDING_DEPOSIT \| PENDING_APPROVAL].length` |
| Tickets abiertos | `tickets[!CLOSED && !FORCE_CLOSED].length` |
| Áreas comunes activas | `areas[ACTIVE].length` / subtítulo `areas[MAINTENANCE].length` |
| Propietarios pendientes | `users[PENDING && role=OWNER].length` |

### Derivaciones de contadores (owner)
| Tarjeta | Derivación |
|---|---|
| Mis unidades | `myOwnerships[ACTIVE].length` |
| Mis reservas activas | `reservations[PENDING_DEPOSIT \| PENDING_APPROVAL \| APPROVED].length` |
| Mis tickets activos | `tickets[!CLOSED && !FORCE_CLOSED].length` |

---

## [Sprint 9-10] 2026-05-14 — Fix: Loading/Skeleton freeze

### Arquitectura / Infraestructura
- **[FIXED]** `App.tsx`: `getSessionUser()` ahora usa `.catch().finally()` en lugar de `.then()` simple. Si Supabase no responde o rechaza, `setBooting(false)` se garantiza vía `finally`, evitando que la pantalla "Cargando..." quede congelada permanentemente.  
  _Motivo: unhandled rejection dejaba `booting = true` forever; el único recovery era borrar caché del navegador._  
  → [docs/architecture.md §Inicialización de sesión](../architecture.md#inicialización-de-sesión)
- **[FIXED]** 8 páginas + `AppShellLayout`: agregado `try/catch/finally` en todos los bloques de fetch de datos. `setLoading(false)` ahora se garantiza via `finally` incluso si el servicio lanza excepción, eliminando skeletons que quedaban pegados al navegar.  
  _Motivo: sin `finally`, cualquier error en Supabase dejaba `loading = true` indefinidamente en esa ruta._  
  Archivos: `pqr-admin-dashboard.tsx`, `pqr-admin-detail.tsx`, `pqr-list-page.tsx`, `unit-detail-page.tsx`, `areas-page.tsx`, `units-page.tsx`, `users-page.tsx`, `app-shell-layout.tsx`.
- **[FIXED]** Páginas con `void (async () => {...})()`: agregado patrón `cancelled` flag en el cleanup del `useEffect`. Evita que callbacks de peticiones anteriores actualicen el estado de un componente desmontado al navegar rápidamente entre pantallas.  
  _Motivo: race condition — al navegar rápido, la petición de la página anterior completaba y sobrescribía el estado de loading de la página nueva._
- **[CHANGED]** `vite.config.ts`: PWA cambiada de `registerType: 'autoUpdate'` a `registerType: 'prompt'` con `skipWaiting: false`. El service worker ya no se activa en medio de una sesión activa.  
  _Motivo: `autoUpdate` + `skipWaiting` implícito podía reemplazar el SW mientras peticiones estaban en vuelo, dejando estados de loading huérfanos y congelando la UI._

---

## [Sprint 9-10] 2026-05-14 — Fixes UX: Nueva Reserva (móvil)

### Módulo 2 · Zonas Comunes
- **[FIXED]** Chips de horario en `flex flex-wrap` en lugar de `flex overflow-x-auto`. Eliminado el desbordamiento horizontal que expandía el viewport en móvil y rompía el calendar picker.  
  _Motivo: los hijos de `grid` con `min-width: auto` impiden que `overflow-x-auto` funcione; `flex-wrap` resuelve el problema sin necesidad de `min-w-0` en cascada._  
  → [DESIGN_GUIDELINES.md §11](../../DESIGN_GUIDELINES.md#11-selector-de-franja-horaria-reservas)
- **[FIXED]** Regla R-02: el día de hoy se deshabilita en el calendario si el horario operativo del área ya cerró (no quedan slots ≥ `ahora + 30 min`). Antes era siempre seleccionable y mostraba el panel vacío.  
  _Motivo: evitar que el usuario seleccione un día sin horarios disponibles._  
  → [BUSINESS_RULES.md §R-02](../../BUSINESS_RULES.md#módulo-4--reservas)
- **[CHANGED]** Flujo de acceso a nueva reserva: el usuario llega desde "Áreas disponibles" → botón "Reservar" → `/app/reservations/new?area=<id>`. La ruta sin `?area` redirige a `/app/areas`.  
  → [module-02-areas.md §Flujo Crear Reserva](../modules/module-02-areas.md#flujo-crear-una-reserva-propietario)

---

## [Sprint 9-10] 2026-05-13 — Migración a Supabase (Phase 1.5)

### Arquitectura / Infraestructura
- **[CHANGED]** Capa de persistencia migrada de `MockLocalRepository` (localStorage) a Supabase (PostgreSQL 15) client-side. Los 4 servicios reescritos; los componentes no cambiaron.  
  _Motivo: pasar de datos de demostración a persistencia real manteniendo la arquitectura de 3 capas._  
  → [docs/architecture.md](../architecture.md)
- **[ADDED]** Cliente Supabase tipado en `src/lib/supabase.ts` + mapeador de errores Postgres/Auth → español en `src/lib/supabase-errors.ts`.
- **[REMOVED]** Directorio `src/mocks/` completo (seed JSON, MockLocalRepository, mockNetworkDelay, newId).  
  _Motivo: reemplazado por Supabase; los datos de prueba masivos no son necesarios en producción._
- **[CHANGED]** `src/domain/types/mock-database.types.ts` → `src/domain/types/domain.types.ts`. Eliminados `password_plain`, `MockDatabase`. Agregados `reference_number?`, `auth_id?`, `storage_path`.  
  _Motivo: los tipos de dominio ahora mapean 1:1 al esquema real de Supabase._

### Base de Datos
- **[ADDED]** Esquema PostgreSQL completo: 6 migrations SQL en `supabase/migrations/` (enums, tablas, índices, RLS, triggers, funciones).  
  → [docs/database.md](../database.md)
- **[ADDED]** RLS habilitado en 12 tablas. Políticas separadas por verbo (INSERT/UPDATE/DELETE/SELECT) para evitar conflictos con `FOR ALL`.  
  → [docs/database.md §7](../database.md#7-row-level-security)
- **[ADDED]** RPC `get_occupancy(area_id, start_dt, end_dt)` con `SECURITY DEFINER + SET search_path = public` para validar cupo en zonas `SHARED_CAPPED` sin exponer reservaciones ajenas.  
  → [docs/database.md §5](../database.md#5-funciones-y-rpcs)
- **[ADDED]** RPC `reset_database()` para administradores: trunca tablas en orden FK inverso, preserva admin y categorías PQR.
- **[ADDED]** Triggers `trg_pqr_reference` y `trg_reservation_reference` para generar `PQR-{YYYY}-{NNN}` y `RES-{YYYY}-{NNNN}` automáticamente.  
  _Motivo: los UUIDs son opacos para el usuario; los números de referencia son legibles y citables._
- **[ADDED]** Funciones helper `current_user_role()` y `current_app_user_id()` con `SECURITY DEFINER` para evitar recursión circular en policies RLS de `users`.  
  _Motivo: la policy SELECT de `users` llama a `current_user_role()` que lee `users` — sin el bypass se produce un loop._
- **[ADDED]** Seeds: `002_admin_profile.sql` (solo perfil admin) + `003_pqr_categories.sql` (catálogo). Seed de datos masivos eliminado.
- **[ADDED]** `supabase/000_prerequisites.sql` — extensiones, permisos de schema, bloque de limpieza para re-instalación.
- **[ADDED]** `supabase/SETUP.md` — guía paso a paso de setup con orden de ejecución, verificaciones y notas de seguridad.

### Módulo Auth
- **[CHANGED]** `auth.service.ts` reescrito: `login()` usa `supabase.auth.signInWithPassword()` + query de perfil; `register()` crea auth user + perfil; `getSessionUser()` restaura sesión al recargar.  
  → [BUSINESS_RULES.md §Auth](../../BUSINESS_RULES.md)
- **[CHANGED]** `auth-store.ts`: `userId: string` → `user: SafeUser | null`. Los route guards leen `user.role` directamente, sin consultar la DB.
- **[CHANGED]** `App.tsx`: inicialización de sesión en `useEffect` con `getSessionUser()` + `onAuthStateChange`. Eliminado import de `db`.

### Módulo Core
- **[CHANGED]** `core.service.ts` reescrito: CRUD de buildings/units/users/ownerships vía Supabase. `activateUser()` con rollback explícito si falla el insert de ownerships.  
  _Motivo: la operación de activación requiere atomicidad — si la creación de ownerships falla, el status del usuario vuelve a PENDING._
- **[CHANGED]** `buildings-page`, `units-page`, `users-page`: error handling real con mensajes inline en lugar de `alert()`.

### Módulo Reservaciones
- **[CHANGED]** `reservations.service.ts` reescrito. `getOccupancy()` delega a RPC Postgres.
- **[CHANGED]** `validateReservationConstraints()`: una sola query paralela carga reservaciones activas del área + bloqueos; los 11 checks JS corren sobre ese array.  
  _Motivo: minimizar round-trips a la DB manteniendo la lógica de validación en el cliente._

### Módulo PQR
- **[CHANGED]** `pqr.service.ts` reescrito. Funciones duplicadas (`getPqrTickets`, `createPqrTicket`, etc.) eliminadas — consolidadas en versión canónica.
- **[CHANGED]** `rejectSolution()`: lee `rejection_count` actual de DB antes de calcular el nuevo valor (evita race condition).
- **[ADDED]** Realtime subscription en `pqr-detail-page.tsx`: WebSocket en canal `pqr_messages:{ticketId}`. Nuevos mensajes llegan sin refetch; cleanup con `removeChannel` en desmontaje.  
  _Motivo: experiencia de chat en tiempo real para admin y propietario sin polling._
- **[CHANGED]** `ticket.reference_number` mostrado en header y título del drawer (en lugar del UUID).

### UX / Componentes
- **[ADDED]** `src/stores/toast-store.ts` + `src/components/ui/toast-container.tsx`: sistema de toasts con auto-dismiss (4.5s), tipos success/error/warning/info. Reemplaza `alert()` en toda la app.
- **[ADDED]** `src/components/ui/page-skeleton.tsx`: componente reutilizable con variantes `table | cards | detail` para estados de carga iniciales.
- **[CHANGED]** `app-banner.tsx`: eliminadas estadísticas dinámicas (dependían del mock). Serán rellenadas con datos reales en siguiente iteración.
- **[CHANGED]** `dashboard-page.tsx`: tarjetas de estadísticas muestran `—` hasta que sean conectadas a queries reales.

### Documentación
- **[ADDED]** `docs/database.md` — documentación técnica completa del esquema: 12 tablas, 15 ENUMs, 21 índices, 4 funciones, 2 triggers, matriz RLS, storage buckets, decisiones de diseño.  
  → [docs/database.md](../database.md)
- **[CHANGED]** `docs/architecture.md` — actualizado completamente: stack Supabase, nueva arquitectura de 3 capas, flujo de datos, Realtime.
- **[CHANGED]** `CLAUDE.md` — actualizado: stack, estructura de archivos, referencia a `docs/database.md` y `supabase/SETUP.md`.

---

## [Sprint 1-2] 2026-03-01 — Arquitectura Base y Setup

### Arquitectura / Infraestructura
- **[ADDED]** Setup Vite + React 19 + TypeScript strict + TailwindCSS 4.
- **[ADDED]** PWA con manifest y service worker (vite-plugin-pwa + Workbox).
- **[ADDED]** Sistema de autenticación mock con sessionStorage para userId.
- **[ADDED]** `MockLocalRepository` wrapeando localStorage como capa de persistencia.
- **[ADDED]** Componentes base: `AppShellLayout`, sidebar drawer, `Modal`.
- **[DECISION]** Mock layer de 3 sub-capas (seed data → repository → services) para que Phase 2 solo cambie imports de servicios, no componentes.  
  _Motivo: separación de responsabilidades que protege el trabajo UI al migrar al backend._  
  → [docs/architecture.md §Mock Data Layer](../architecture.md#mock-data-layer)

---

## [Sprint 3-4] 2026-03-15 — Módulo 1: Gestión Core

### Módulo 1 · Core
- **[ADDED]** CRUD de Torres/Bloques con tipos `TOWER | BLOCK`.  
  → [docs/modules/module-01-core.md](../modules/module-01-core.md)
- **[ADDED]** CRUD de Unidades con tipos `APARTMENT | PARKING | STORAGE`.
- **[ADDED]** Flujo de auto-registro de propietarios: estado `PENDING → ACTIVE` con asignación de unidad.  
  → [BUSINESS_RULES.md §A-01–A-08](../../BUSINESS_RULES.md)
- **[ADDED]** Dashboard diferenciado por rol (`ADMIN` / `OWNER`).
- **[ADDED]** Gestión de Ownership con tipos `OWNER | TENANT | RESIDENT`.

---

## [Sprint 5-6] 2026-04-15 — Módulo 2: Zonas Comunes y Reservas

### Módulo 2 · Zonas Comunes
- **[ADDED]** Catálogo de zonas comunes con configuración granular (capacidad, depósito, límites, horarios por día).  
  → [docs/modules/module-02-areas.md](../modules/module-02-areas.md)
- **[ADDED]** Calendario de disponibilidad con slots de 30 minutos.  
  _Motivo: estándar mínimo de granularidad para reservas de espacios compartidos._  
  → [BUSINESS_RULES.md §R-01](../../BUSINESS_RULES.md)
- **[ADDED]** Flujo completo de reserva: `PENDING_DEPOSIT → PENDING_APPROVAL → APPROVED`.
- **[ADDED]** Modos de aprobación `AUTO | MANUAL` por área.
- **[ADDED]** Modos de concurrencia `EXCLUSIVE | SHARED | SHARED_CAPPED`.
- **[ADDED]** Bloqueos de mantenimiento (`AreaBlock`) con slots en ámbar.
- **[ADDED]** Validación de restricciones: límites diario, semanal, mensual por propietario.  
  → [BUSINESS_RULES.md §R-10–R-14](../../BUSINESS_RULES.md)

### Módulo 2 · UX Reservas (nueva reserva)
- **[CHANGED]** Selector de unidad eliminado del formulario de nueva reserva — usa automáticamente la unidad del usuario.  
  _Motivo: simplificar flujo; propietario con una unidad no debería seleccionarla._
- **[ADDED]** Layout de dos columnas: calendario (izq) + panel horarios (der).
- **[ADDED]** Panel de horarios colapsable: click en fecha abre/cierra.
- **[ADDED]** Selección de rango en dos toques (click inicio → click fin) con rango resaltado.  
  → [DESIGN_GUIDELINES.md §11 Selector de Franja Horaria](../../DESIGN_GUIDELINES.md#11-selector-de-franja-horaria-reservas)
- **[ADDED]** Horarios ocupados en rojo sin revelar quién los reservó (privacidad).  
  → [BUSINESS_RULES.md §R-07](../../BUSINESS_RULES.md)

### Diseño / UX · Panel de Administración de Zonas
- **[CHANGED]** Modal de configuración (14–21 campos) reemplazado por panel sidebar inline + area card destacada con ring azul.  
  _Motivo: modal desbordaba pantalla; el panel permite contexto permanente (lista siempre visible) y soporta 30+ campos sin degradación._  
  → [DESIGN_GUIDELINES.md §12 Panel de Administración Inline](../../DESIGN_GUIDELINES.md#12-panel-de-administraci%C3%B3n-inline-zonas-comunes)
- **[ADDED]** Prop `size="lg"` en `Modal` para acciones de creación con muchos campos (max-w-2xl, 85vh, body scrolleable).  
  → `src/components/ui/modal.tsx`
- **[CHANGED]** Estado `settingsTarget` → `configTarget`; eliminado `expandedArea` (nunca usado).  
  → `src/pages/admin/common-areas-admin-page.tsx`

### Sidebar / Layout
- **[CHANGED]** Sidebar estático reemplazado por sidebar colapsable: 240px expandido / 80px colapsado.  
  _Motivo: +250px de espacio de trabajo; mejor UX en pantallas medianas._  
  → [DESIGN_GUIDELINES.md §3 Sidebar](../../DESIGN_GUIDELINES.md)
- **[ADDED]** Iconos SVG para cada opción de navegación con tooltips al colapsar.
- **[ADDED]** Estado de sidebar persistente en sessionStorage.

### Mock Data
- **[CHANGED]** Data de prueba simplificada: 2 edificios → 1 torre, 4 unidades → 3, 3 propietarios → 1 (Juan Pérez).  
  _Motivo: demo más limpia; una sola torre cubre todos los flujos del módulo._
- **[CHANGED]** Fechas de mock actualizadas a 2026.

---

## [Sprint 7-8] 2026-05-11 — Módulo 3: PQR (en curso)

### Módulo 3 · PQR
- **[ADDED]** Especificación completa del módulo PQR: entidades, flujo BPMN, estados, categorías, SLA.  
  → [docs/modules/module-03-pqr.md](../modules/module-03-pqr.md)
- **[ADDED]** Reglas de negocio P-01–P-23 formalizadas.  
  → [BUSINESS_RULES.md §Módulo 5 PQR](../../BUSINESS_RULES.md)

### Documentación / Infraestructura
- **[ADDED]** Sistema de documentación estructurado: `docs/modules/`, `docs/changelog/`.
- **[CHANGED]** Reorganización de docs: specs de módulos en `docs/modules/`, arquitectura en `docs/architecture.md`, guía Phase 2 en `docs/phase2-backend-guide.md`.
- **[ADDED]** Skill `doc-sync` para actualización sistemática de docs al finalizar tareas de implementación.  
  → [.claude/skills/doc-sync/SKILL.md](../../.claude/skills/doc-sync/SKILL.md)
- **[REMOVED]** `CAMBIOS_REALIZADOS.md` (contenido absorbido en este CHANGELOG).
- **[REMOVED]** `docs/proximos-pasos.md` (contenido absorbido en `module-03-pqr.md`).
- **[REMOVED]** `docs/resumen-optimizaciones-ux-administracion.md` (contenido absorbido en `DESIGN_GUIDELINES.md §12`).
