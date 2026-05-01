# Documentación MVP Condominium — Índice

Bienvenido a la documentación del **MVP de Gestión de Condominios**. Este índice te guía a través de todos los documentos disponibles.

**Estado Actual**: ✅ Módulo 2 Completado (Sprint 5-6) | 🎯 Módulo 3 en Planificación  
**Progreso**: 67% del MVP Frontend completado

---

## 📚 Documentos Disponibles

### 0. **Próximos Pasos** (`proximos-pasos.md`) ⭐ NUEVO
**Para**: Planificación de Módulo 3
**Contenido**:
- Resumen de logros Módulos 1 y 2
- Especificación preview de PQR (entidades, flujos, validaciones)
- Preguntas de negocio a resolver antes de implementar
- Hoja de ruta para Sprint 7-8

**Cuándo leer**: Antes de aprobar la planificación del Módulo 3

---

### 1. **Arquitectura General** (`arquitectura-general-mvp.md`)
**Para**: Desarrolladores, arquitectos, entendimiento general del sistema

Cubre:
- Stack tecnológico completo
- Arquitectura de tres capas (Seed Data → Repository → Services → Pages)
- Flujo de datos (lecturas/escrituras)
- Gestión de estado (Zustand, localStorage, sessionStorage)
- Rutas y control de acceso (Guards, ProtectedRoute, AdminRoute, OwnerRoute)
- Domain types en TypeScript
- Desarrollo local y setup
- Roadmap Phase 2

**Cuándo leer**: Primero. Antes de meterte en cualquier módulo específico.

---

### 2. **Módulo 1: Gestión Core** (`modulo1-gestion-core.md`)
**Para**: Entender la estructura física del condominio

Cubre:
- Gestión de torres/bloques
- CRUD de unidades (apartamentos, parqueaderos, trasteros)
- Gestión de usuarios (activos, pendientes)
- Flujo de registro y aprobación de propietarios
- Asignación de unidades con relación de tipo (OWNER, TENANT, RESIDENT)
- Validaciones
- Rutas y componentes

**Cuándo leer**: Si trabajas en Features de Core o necesitas entender cómo se modela la estructura.

---

### 3. **Módulo 2: Zonas Comunes y Reservas** (`modulo2-gestion-zonas-comunes-reservas.md`)
**Para**: Entender el ciclo completo de reservas

Cubre:
- Conceptos: roles, ciclo de vida de reservas, horarios, bloqueos
- Flujos: crear reserva, confirmar depósito, aprobar/rechazar, cancelar
- Intervalos de 30 minutos
- Panel de horarios disponibles/ocupados
- Auto-aprobación si depósito = 0
- Tiempo de limpieza
- Validaciones: conflictos, horario operativo, límite mensual
- Campos personalizados por área
- Modo de aprobación (AUTO/MANUAL) desacoplado de depósito
- Modo de reservas concurrentes (EXCLUSIVE/SHARED/SHARED_CAPPED)
- Rutas y componentes
- Datos mock
- Servicios disponibles
- Componentes compartidos
- **[NUEVO Sprint 2]** Sección de Ajustes Implementados (Panel inline + Modal lg)
- Testing recomendado

**Cuándo leer**: Si trabajas en features de reservas o admin de zonas.

---

### 3b. **Resumen: Optimizaciones UX Administración** (`resumen-optimizaciones-ux-administracion.md`) ⭐ NUEVO
**Para**: Entender los cambios de UX en administración de zonas

Cubre:
- Problema: Modal de configuración desbordaba (14–21 campos)
- Solución: Panel inline sidebar + Modal `size="lg"`
- Implementación técnica (Modal component, grid layout, toggle)
- Comportamiento responsivo (desktop sticky, mobile stack)
- Impacto funcional y resultados esperados
- Testing checklist

**Cuándo leer**: Si implementas o revisa los cambios UX en Módulo 2

---

### 4. **Guía de Implementación Phase 2** (`guia-implementacion-fase2.md`)
**Para**: Preparar la transición a backend real

Cubre:
- Estrategia de migración (UI sin cambios, solo services)
- Setup de backend (Node.js, Express, Prisma)
- Migración de servicios (mock → API real)
- Configuración de BD (PostgreSQL schema)
- Autenticación (JWT, httpOnly cookies)
- Testing (integración, E2E)
- Deploy (variables de env, Vercel, backends)
- Database migrations
- Logging y monitoreo
- Checklist completo

**Cuándo leer**: Cuando estés listo para empezar Phase 2 (backend real).

---

## 🗂️ Estructura de Archivos Relacionados

```
docs/
├── INDEX.md                                   ← TÚ ESTÁS AQUÍ
├── arquitectura-general-mvp.md
├── modulo1-gestion-core.md
├── modulo2-gestion-zonas-comunes-reservas.md
├── resumen-optimizaciones-ux-administracion.md  ⭐ NUEVO
├── proximos-pasos.md                           ⭐ NUEVO
└── guia-implementacion-fase2.md

src/
├── App.tsx                                    ← Rutas principales
├── layouts/
│   └── app-shell-layout.tsx                  ← Sidebar colapsable
├── pages/
│   ├── core/
│   │   ├── buildings-page.tsx
│   │   ├── units-page.tsx
│   │   └── users-page.tsx
│   ├── areas/
│   │   └── areas-page.tsx
│   ├── reservations/
│   │   ├── new-reservation-page.tsx          ← Calendario + horarios
│   │   └── my-reservations-page.tsx
│   └── admin/
│       ├── common-areas-admin-page.tsx
│       └── reservation-queue-page.tsx
├── services/
│   ├── auth.service.ts
│   ├── core.service.ts
│   └── reservations.service.ts
├── stores/
│   └── auth-store.ts                         ← Estado global
└── mocks/
    ├── mock-local-repository.ts              ← "BD" en memoria
    └── data/
        ├── users.json
        ├── buildings.json
        ├── units.json
        ├── ownerships.json
        ├── common-areas.json
        ├── reservations.json
        └── area-blocks.json
```

---

## 🎯 Rutas de Lectura por Rol

### Desarrollador Full-Stack (Implementación Phase 2)

1. **Arquitectura General** — Entiende la estructura actual
2. **Módulo 1 + 2** — Mapea qué debe ir en backend
3. **Guía Phase 2** — Plan paso a paso

### Frontend Developer (Agregar features)

1. **Arquitectura General** — Cómo está todo conectado
2. **Módulo relevante** (1 o 2) — Flujos y validaciones
3. **Código fuente** — Lee los Pages/Components

### Product Owner / Stakeholder

1. **Arquitectura General** (sección Stack/Modules)
2. **Módulo relevante** (flujos de usuario)
3. Salta la implementación técnica

### QA / Testing

1. **Módulo 1 + 2** → sección "Testing Recomendado"
2. **Flujos de Usuario** detallados en cada módulo
3. **Happy paths** y **edge cases** descriptos

---

## 🚀 Inicio Rápido

### Para correr el MVP

```bash
git clone <repo>
cd mvp-condominium
npm install
npm run dev
```

Credenciales de demo:
- **Admin**: admin@condominio.com / admin123
- **Propietario**: juan.perez@email.com / owner123

### Para entender el código

1. Lee **Arquitectura General** (15 min)
2. Abre `src/App.tsx` (entiende rutas)
3. Abre `src/pages/reservations/new-reservation-page.tsx` (ejemplo de feature)
4. Mira `src/services/reservations.service.ts` (cómo se comunican)

---

## 📋 Checklist de Comprensión

Después de leer, deberías poder responder:

### Arquitectura General
- [ ] ¿Cuáles son las tres capas del MVP?
- [ ] ¿Dónde se guardan los datos (localStorage)?
- [ ] ¿Cuál es el rol de los Guards en routing?

### Módulo 1 (Core)
- [ ] ¿Cómo se vinculan propietarios con unidades?
- [ ] ¿Cuál es la diferencia entre `User.role` y `Ownership.relationship_type`?
- [ ] ¿Cuál es el flujo de aprobación de un usuario?

### Módulo 2 (Reservas)
- [ ] ¿Cómo se calcula la disponibilidad en el calendario?
- [ ] ¿Cuándo una reserva es auto-aprobada?
- [ ] ¿Cómo se manejan los conflictos de horario?
- [ ] ¿Cuál es el impacto del `cleanup_time_minutes`?

### Phase 2
- [ ] ¿Qué cambia y qué NO cambia al migrar a backend?
- [ ] ¿Cuál es la estrategia de autenticación (JWT)?
- [ ] ¿Qué herramientas se usan en el backend (Express, Prisma)?

---

## 🔗 Enlaces Útiles

- **Código fuente**: `/src`
- **Especificación de datos**: `/src/domain/types/mock-database.types.ts`
- **Mock data**: `/src/mocks/data/*.json`
- **README principal**: `/README.md`
- **CLAUDE.md (instrucciones de proyecto)**: `/CLAUDE.md`

---

## 💬 Preguntas Frecuentes

### ¿Por qué no hay backend en Phase 1?
Para validar UX/UI rápidamente. El MVP demuestra todos los flujos sin invertir en infraestructura de backend.

### ¿Puedo cambiar el código?
Sí. Este MVP es la base. La arquitectura está diseñada para ser **fácil de extender y migrar**.

### ¿Cuánto toma ir a Phase 2?
Estimado 4-5 meses con un equipo de 2-3 personas (1 backend, 2 frontend/full-stack).

### ¿Los datos mock se pierden si refresco?
No, están en localStorage. Solo se pierden si ejecutas "Reiniciar data de prueba" (admin).

### ¿Cómo agrego un módulo nuevo?
1. Define tipos en `src/domain/types/`
2. Crea seed data en `src/mocks/data/`
3. Implementa servicio en `src/services/`
4. Crea páginas en `src/pages/`
5. Agrega rutas en `src/App.tsx`
6. Documenta el módulo en `docs/`

---

## 📞 Contacto / Feedback

Si tienes dudas sobre la documentación o el código:

1. Revisa el archivo relevante en `docs/`
2. Busca la pregunta en el código fuente (comentarios)
3. Consulta `CLAUDE.md` para instrucciones de proyecto

---

**Versión**: 1.1  
**Última actualización**: 2026-04-27  
**Estado**: Módulo 2 Completado + Optimizaciones UX implementadas

**Cambios recientes**:
- ✅ Sprint 5-6 completado (Módulo 2 con optimizaciones)
- ✅ Documentación de optimizaciones UX (resumen-optimizaciones-ux-administracion.md)
- ✅ Hoja de ruta para Módulo 3 (proximos-pasos.md)
- ✅ Modal component actualizado con `size` prop
- ✅ Grid layout responsivo en administración de zonas

¡Feliz desarrollo! 🚀
