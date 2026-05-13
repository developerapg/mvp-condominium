# Condominium System — MVP

Sistema integral de gestión de propiedad horizontal (PWA + Web).

---

## Visión General

**Condominium System** es una solución digital para la gestión moderna de conjuntos residenciales. El sistema democratiza el acceso a herramientas de administración profesional mediante una PWA accesible desde cualquier dispositivo.

- **Administradores**: centralización de operaciones, trazabilidad completa, automatización de procesos repetitivos
- **Propietarios**: transparencia, acceso 24/7 a información y canales oficiales de comunicación

---

## Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| Framework | React 19 + TypeScript (strict) |
| Build | Vite |
| Estilos | TailwindCSS 4 (mobile-first) |
| Estado | Zustand (sessionStorage + localStorage) |
| Routing | React Router v6 |
| Formularios | React Hook Form + Zod |
| Fechas | date-fns |
| Visualización BPMN | bpmn-js |
| PWA | vite-plugin-pwa + Workbox |
| Backend (Phase 2) | Node.js + Express + PostgreSQL |

---

## Módulos

| # | Módulo | Estado | Roles |
|---|--------|--------|-------|
| 1 | Gestión Core (edificios, unidades, usuarios) | Completo | Admin |
| 2 | Zonas Comunes y Reservas | Completo | Admin + Propietario |
| 3 | PQR (radicación y gestión de tickets) | En curso | Admin + Propietario |
| 4 | Comunicados | Diferido | — |
| 5 | Mantenimientos | Diferido | — |

---

## Comandos

```bash
npm run dev        # Servidor de desarrollo
npm run build      # tsc -b && vite build
npm run lint       # ESLint
npm run preview    # Preview del build de producción
```

---

## Documentación

Toda la documentación del proyecto está en [`docs/`](./docs/INDEX.md).

| Documento | Propósito |
|-----------|-----------|
| [docs/INDEX.md](./docs/INDEX.md) | Índice maestro — empieza aquí |
| [docs/architecture.md](./docs/architecture.md) | Arquitectura técnica y patrón de 3 capas |
| [docs/modules/module-01-core.md](./docs/modules/module-01-core.md) | Spec Módulo 1: Core |
| [docs/modules/module-02-areas.md](./docs/modules/module-02-areas.md) | Spec Módulo 2: Zonas Comunes |
| [docs/modules/module-03-pqr.md](./docs/modules/module-03-pqr.md) | Spec Módulo 3: PQR |
| [docs/phase2-backend-guide.md](./docs/phase2-backend-guide.md) | Guía de migración Phase 2 |
| [docs/changelog/CHANGELOG.md](./docs/changelog/CHANGELOG.md) | Historial de cambios |
| [BUSINESS_RULES.md](./BUSINESS_RULES.md) | Contratos de reglas de negocio |
| [DESIGN_GUIDELINES.md](./DESIGN_GUIDELINES.md) | Estándares de UI/UX |
