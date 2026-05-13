# Documentación — Condominium System MVP

Índice maestro de toda la documentación del proyecto. Esta es la puerta de entrada: si buscas algo, empieza aquí.

**Última actualización**: 2026-05-13

---

## Estructura de Documentación

```
docs/
├── INDEX.md                     ← Este archivo
├── architecture.md              ← Arquitectura técnica y stack
├── database.md                  ← Esquema BD: tablas, RLS, RPCs, triggers
├── phase2-backend-guide.md      ← Guía de migración al backend
├── modules/
│   ├── module-01-core.md        ← Módulo 1: Gestión Core (edificios, unidades, usuarios)
│   ├── module-02-areas.md       ← Módulo 2: Zonas Comunes y Reservas
│   └── module-03-pqr.md        ← Módulo 3: PQR (radicación y gestión de tickets)
└── changelog/
    └── CHANGELOG.md             ← Historial de cambios con trazabilidad completa

Raíz del proyecto:
├── BUSINESS_RULES.md            ← Contratos de reglas de negocio (fuente de verdad)
├── DESIGN_GUIDELINES.md         ← Estándares de UI/UX (fuente de verdad)
├── CLAUDE.md                    ← Instrucciones para Claude Code
└── README.md                    ← Visión general del proyecto

Supabase:
├── supabase/SETUP.md            ← Guía de setup paso a paso
├── supabase/000_prerequisites.sql
├── supabase/migrations/001–006  ← Schema SQL
└── supabase/seed/001–003        ← Datos iniciales
```

---

## Estado del Proyecto

| Módulo | Estado | Sprints | Doc |
|--------|--------|---------|-----|
| Arquitectura base | Completo | 1-2 | [architecture.md](./architecture.md) |
| Módulo 1: Core | Completo | 3-4 | [module-01-core.md](./modules/module-01-core.md) |
| Módulo 2: Zonas Comunes | Completo | 5-6 | [module-02-areas.md](./modules/module-02-areas.md) |
| Módulo 3: PQR | Completo | 7-10 | [module-03-pqr.md](./modules/module-03-pqr.md) |
| Migración Supabase | Completo | 9-10 | [database.md](./database.md) |
| Módulo 4: Comunicados | Diferido (Phase 3) | — | — |
| Módulo 5: Mantenimientos | Diferido (Phase 3) | — | — |

---

## Rutas de Lectura por Rol

### Desarrollador frontend (agregar features)
1. [architecture.md](./architecture.md) — patrón de 3 capas y flujo de datos
2. [database.md](./database.md) — esquema, RLS y RPCs disponibles
3. `module-0X` del módulo relevante — flujos, validaciones, rutas
4. [DESIGN_GUIDELINES.md](../DESIGN_GUIDELINES.md) — patrones de componentes y colores
5. [BUSINESS_RULES.md](../BUSINESS_RULES.md) — reglas que no puedes romper

### Setup inicial del proyecto
1. [supabase/SETUP.md](../supabase/SETUP.md) — guía paso a paso de instalación
2. [database.md](./database.md) — referencia del esquema para entender los scripts SQL

### Desarrollador para Phase 2 (backend adicional)
1. [architecture.md](./architecture.md) — capa de servicios y tipos de dominio
2. [phase2-backend-guide.md](./phase2-backend-guide.md) — estrategia de migración paso a paso
3. [BUSINESS_RULES.md](../BUSINESS_RULES.md) — validaciones que el backend debe respetar

### Product Owner / Stakeholder
1. [README.md](../README.md) — visión, stack, módulos
2. `module-0X` relevante — flujos de usuario y casos de uso
3. [changelog/CHANGELOG.md](./changelog/CHANGELOG.md) — qué cambió y por qué

### QA / Testing
1. `module-0X` relevante — sección "Reglas de Negocio" y "Cobertura de Datos Mock"
2. [BUSINESS_RULES.md](../BUSINESS_RULES.md) — matriz de acceso por rol
3. [changelog/CHANGELOG.md](./changelog/CHANGELOG.md) — cambios recientes a validar

---

## Protocolo de Actualización

**Principio**: un solo lugar de verdad por tipo de información. Cambias el código → cambias el doc. Son la misma tarea.

| Tipo de cambio | Doc a actualizar | Siempre agregar |
|----------------|-----------------|-----------------|
| Nueva regla de negocio | `BUSINESS_RULES.md` | Entrada en `CHANGELOG.md` |
| Cambio de regla existente | `BUSINESS_RULES.md` | Entrada en `CHANGELOG.md` |
| Nuevo componente o patrón UI | `DESIGN_GUIDELINES.md` | Entrada en `CHANGELOG.md` |
| Nueva feature o flujo en módulo | `docs/modules/module-0X.md` | Entrada en `CHANGELOG.md` |
| Cambio arquitectónico | `docs/architecture.md` + `CLAUDE.md` | Entrada en `CHANGELOG.md` |
| Nueva pantalla o ruta | `docs/modules/module-0X.md` (sección rutas) | — |

**Skill de ayuda**: `.claude/skills/doc-sync/SKILL.md` — actívalo al terminar cualquier tarea de implementación para que Claude identifique qué docs actualizar.

---

## Glosario Rápido

| Término | Significado |
|---------|-------------|
| Phase 1.5 | Frontend con Supabase client-side, sin backend Node.js |
| Phase 2 | Backend adicional Node.js + APIs propias (futuro) |
| RLS | Row Level Security — seguridad a nivel de fila en PostgreSQL |
| RPC | Remote Procedure Call — función Postgres invocable desde el cliente |
| SLA | Service Level Agreement — tiempo máximo de respuesta por categoría de PQR |
| CSAT | Customer Satisfaction Score — encuesta de 1-5 estrellas al cerrar un ticket |
| Ownership | Relación entre Usuario y Unidad (OWNER / TENANT / RESIDENT) |
| AreaBlock | Bloqueo de mantenimiento en un área común |
| reference_number | Identificador legible generado por trigger: `PQR-YYYY-NNN`, `RES-YYYY-NNNN` |
