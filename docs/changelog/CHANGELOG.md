# CHANGELOG — Condominium System MVP

Trazabilidad de cambios por sprint. Cada entrada referencia la regla o sección del doc afectado y documenta el motivo de la decisión.

Formato de cada entrada: **[TIPO]** descripción. _Motivo._ → `doc afectado`

Tipos: `ADDED` · `CHANGED` · `FIXED` · `REMOVED` · `DECISION`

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
