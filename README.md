# Condominium System - MVP

> Sistema integral de gestión de propiedad horizontal (PWA + Web)

## 📋 Tabla de Contenidos

- [Visión General](#-visión-general)
- [Arquitectura del Sistema](#-arquitectura-del-sistema)
- [Estrategia de MVP](#-estrategia-de-mvp)
- [Módulos Funcionales](#-módulos-funcionales)
- [Stack Tecnológico](#-stack-tecnológico)
- [Estructura de Datos Mock](#-estructura-de-datos-mock)
- [Plan de Implementación](#-plan-de-implementación)
- [Roadmap](#-roadmap)

---

## 🎯 Visión General

**Condominium System** es una solución digital integral para la gestión moderna de conjuntos residenciales, edificios y propiedades horizontales. El sistema democratiza el acceso a herramientas de administración profesional mediante una PWA (Progressive Web App) accesible desde cualquier dispositivo.

### Propuesta de Valor

- **Para Administradores**: Centralización de operaciones, trazabilidad completa y automatización de procesos repetitivos
- **Para Propietarios**: Transparencia en la gestión, acceso 24/7 a información y canales oficiales de comunicación
- **Para el Conjunto**: Reducción de conflictos mediante reglas claras aplicadas automáticamente por el sistema

---

## 🏗️ Arquitectura del Sistema

```
┌─────────────────────────────────────────────────────────────┐
│                    CONDOMINIUM SYSTEM                        │
└─────────────────────────────────────────────────────────────┘
           │                                    │
           │                                    │
    ┌──────▼──────┐                      ┌─────▼──────┐
    │ ADMINISTRADOR│                      │ PROPIETARIO│
    └──────┬──────┘                      └─────┬──────┘
           │                                    │
    ┌──────▼────────────────────────────────────▼──────┐
    │              MÓDULOS PRINCIPALES                  │
    ├───────────────────────────────────────────────────┤
    │ 1. Gestión Core (Unidades y Usuarios)            │
    │ 2. Gestión de Zonas Comunes y Reservas           │
    │ 3. Sistema de Radicación y Gestión de PQR        │
    │ 4. Comunicados (Pendiente definición)            │
    │ 5. Mantenimientos (Pendiente definición)         │
    └───────────────────────────────────────────────────┘
```

### Roles del Sistema

| Rol | Descripción | Nivel de Acceso |
|-----|-------------|-----------------|
| **Administrador** | Personal administrativo del condominio | Total (CRUD en todos los módulos) |
| **Propietario** | Residente propietario de una o más unidades | Limitado (solo sus unidades y servicios) |

---

## 🚀 Estrategia de MVP

### Objetivo del MVP

Crear un **frontend 100% funcional** que demuestre todos los flujos de usuario críticos utilizando datos simulados (mock), sin dependencia de backend real o base de datos.

### Justificación

1. **Validación temprana**: Permite testear UX/UI con usuarios reales antes de invertir en backend
2. **Desarrollo paralelo**: El equipo frontend avanza independientemente mientras se define la arquitectura de backend
3. **Demostración ejecutiva**: Prototipo interactivo para presentar a inversionistas o stakeholders
4. **Definición por uso**: La interacción con el mock revelará requisitos de backend no contemplados inicialmente

### Características del MVP

- ✅ **PWA completa**: Instalable en dispositivos iOS/Android
- ✅ **Responsive design**: Mobile-first, adaptable a tablets y desktop
- ✅ **Mock de datos**: Sistema de archivos JSON simulando base de datos
- ✅ **Estado persistente**: LocalStorage/SessionStorage para simular sesión de usuario
- ✅ **Transiciones realistas**: Simulación de latencia de red (200-500ms)
- ✅ **Validaciones frontend**: Reglas de negocio implementadas en el cliente
- ⏸️ **Backend real**: Diferido a Fase 2
- ⏸️ **Notificaciones push**: Diferido a Fase 2
- ⏸️ **Emails transaccionales**: Diferido a Fase 2

---

## 📦 Módulos Funcionales

### Módulo 1: Gestión Core (Unidades y Usuarios)

**Propósito**: Columna vertebral del sistema. Mapea la estructura física del condominio y gestiona usuarios.

**Alcance MVP**:
- Visualización de estructura de torres/bloques y unidades
- CRUD de unidades (Administrador)
- Vinculación Propietario-Unidad
- Perfil de usuario (Propietario)
- Sistema de roles y permisos (frontend)

**Datos Mock**:
```
/data/
  ├── buildings.json          # Torres/Bloques
  ├── units.json              # Apartamentos, parqueaderos, depósitos
  ├── users.json              # Administradores y Propietarios
  └── unit_owners.json        # Relaciones Usuario-Unidad
```

[📄 Especificación completa del Módulo 1](./docs/modulo1-gestion-core.md)

---

### Módulo 2: Gestión de Zonas Comunes y Reservas

**Propósito**: Digitalizar el uso de espacios compartidos con reglas de negocio aplicadas automáticamente.

**Alcance MVP**:
- Catálogo de zonas comunes con estados (Activo/Mantenimiento)
- Calendario de disponibilidad con bloqueos automáticos
- Flujo completo de solicitud → aprobación → cierre de reserva
- Sistema de depósitos y comprobantes (simulado con archivos base64)
- Restricciones por morosidad/sanción
- Resolución de concurrencia con timestamps

**Datos Mock**:
```
/data/
  ├── common_areas.json       # Zonas comunes (Salón, BBQ, Gym, etc.)
  ├── reservations.json       # Solicitudes y reservas aprobadas
  ├── area_blocks.json        # Bloqueos por mantenimiento
  └── payment_receipts.json   # Comprobantes (base64 simulado)
```

**Gaps funcionales incluidos en MVP**:
- ✅ Cancelación de reservas (hasta 24h antes)
- ✅ Horarios de operación por zona
- ✅ Calendario recurrente de bloqueos
- ⏸️ Sistema de check-out confirmado (Fase 2)

[📄 Especificación completa del Módulo 2](./docs/modulo2-gestion-zonas-comunes-reservas.md)

---

### Módulo 3: Sistema de Radicación y Gestión de PQR

**Propósito**: Canal oficial y auditable de comunicación bidireccional con flujo de trabajo estandarizado.

**Alcance MVP**:
- Radicación de tickets con categorización y adjuntos
- Dashboard con semaforización de SLA
- Visor gráfico del proceso BPMN
- Línea de tiempo unificada (chat + eventos de sistema)
- Protocolo de consenso (máximo 2 rechazos)
- Encuesta CSAT al cierre

**Datos Mock**:
```
/data/
  ├── pqr_tickets.json        # Tickets radicados
  ├── pqr_messages.json       # Chat bidireccional
  ├── pqr_attachments.json    # Archivos adjuntos (base64)
  ├── pqr_categories.json     # Categorías y SLAs
  └── pqr_surveys.json        # Calificaciones CSAT
```

**Gaps funcionales incluidos en MVP**:
- ✅ Tipificación emergente vs no emergente (afecta SLA)
- ⏸️ Derivación a personal externo (Fase 2)
- ⏸️ Notificaciones masivas (diferido a Módulo Comunicados)

[📄 Especificación completa del Módulo 3](./docs/modulo3-gestion-radicacion-pqr.md)

---

### Módulo 4: Comunicados *(Pendiente definición)*

**Propósito**: Canal de difusión masiva de información administrativa.

**Alcance tentativo**:
- Creación de comunicados (texto, imágenes, documentos)
- Segmentación de destinatarios (por torre, tipo de unidad, todos)
- Historial de comunicados enviados
- Confirmación de lectura

---

### Módulo 5: Mantenimientos *(Pendiente definición)*

**Propósito**: Programación y seguimiento de mantenimientos preventivos y correctivos.

**Alcance tentativo**:
- Calendario de mantenimientos programados
- Ordenes de trabajo para proveedores
- Registro fotográfico de evidencias
- Relación con PQRs (un PQR puede generar una orden de mantenimiento)

---

## 🛠️ Stack Tecnológico

### Frontend (MVP - Fase 1)

| Tecnología | Propósito | Justificación |
|------------|-----------|---------------|
| **React 18+** | Framework UI | Ecosistema maduro, component-based, hooks para estado |
| **TypeScript** | Type safety | Prevención de errores, mejor DX, documentación implícita |
| **Vite** | Build tool | Rapidez de HMR, configuración minimal, optimización automática |
| **TailwindCSS** | Styling | Utility-first, consistencia de diseño, mobile-first nativo |
| **Zustand / Jotai** | State management | Más ligero que Redux, API simple, ideal para mock de datos |
| **React Router v6** | Routing | SPA con deep linking, protección de rutas |
| **React Hook Form** | Formularios | Performance, validaciones declarativas |
| **Zod** | Schema validation | Type-safe validations, integración con React Hook Form |
| **date-fns** | Manejo de fechas | Inmutable, modular, mejor que moment.js |
| **bpmn-js** | Visor BPMN | Renderizado de diagramas del flujo PQR |
| **Recharts / Chart.js** | Gráficos | Dashboard de métricas (Fase 1.5 opcional) |

### PWA Essentials

| Tecnología | Propósito |
|------------|-----------|
| **Vite Plugin PWA** | Generación automática de Service Worker y manifest.json |
| **Workbox** | Estrategias de caching (network-first, cache-first) |
| **Web App Manifest** | Instalabilidad, iconos, splash screens, orientación |

### Mock de Datos (Fase 1)

```typescript
// Estructura propuesta
src/
├── mocks/
│   ├── data/                    # JSON files (base de datos simulada)
│   │   ├── buildings.json
│   │   ├── units.json
│   │   ├── users.json
│   │   ├── reservations.json
│   │   └── pqr_tickets.json
│   ├── services/                # Simulación de API calls
│   │   ├── authService.ts       # Login, logout, getCurrentUser
│   │   ├── unitsService.ts      # CRUD de unidades
│   │   ├── reservationsService.ts
│   │   └── pqrService.ts
│   └── utils/
│       ├── delay.ts             # Simular latencia de red (200-500ms)
│       └── localStorage.ts      # Persistencia local
```

**Ventajas de este enfoque**:
- No requiere backend ni base de datos para correr
- Datos predictibles para testing
- Fácil de compartir con stakeholders (deploy estático en Vercel/Netlify)
- Transición suave a API real (solo reemplazar imports de services)

### Backend (Fase 2 - Fuera del alcance del MVP)

| Tecnología | Propósito |
|------------|-----------|
| **Node.js + Express** o **Fastify** | API REST |
| **PostgreSQL** | Base de datos relacional (estructura, usuarios, PQRs) |
| **Redis** | Cache, rate limiting, gestión de sesiones |
| **Prisma** o **TypeORM** | ORM type-safe |
| **Socket.io** | WebSockets para chat en tiempo real (Módulo 3) |
| **AWS S3** o **Cloudinary** | Almacenamiento de archivos |
| **SendGrid** | Emails transaccionales |
| **Firebase Cloud Messaging** | Push notifications |

---

## 📂 Estructura de Datos Mock

### 1. Usuarios y Autenticación

```json
// data/users.json
{
  "users": [
    {
      "id": "usr_001",
      "email": "admin@condominio.com",
      "name": "María González",
      "role": "ADMIN",
      "password_hash": "hashed_password_here",
      "created_at": "2024-01-15T10:00:00Z",
      "preferences": {
        "notifications_push": true,
        "notifications_email": true
      }
    },
    {
      "id": "usr_002",
      "email": "juan.perez@email.com",
      "name": "Juan Pérez",
      "role": "OWNER",
      "password_hash": "hashed_password_here",
      "created_at": "2024-02-01T14:30:00Z",
      "preferences": {
        "notifications_push": false,
        "notifications_email": true
      }
    }
  ]
}
```

### 2. Estructura Física

```json
// data/buildings.json
{
  "buildings": [
    {
      "id": "bld_001",
      "name": "Torre A",
      "type": "TOWER",
      "created_at": "2024-01-10T08:00:00Z"
    },
    {
      "id": "bld_002",
      "name": "Bloque B",
      "type": "BLOCK",
      "created_at": "2024-01-10T08:00:00Z"
    }
  ]
}
```

```json
// data/units.json
{
  "units": [
    {
      "id": "unit_001",
      "building_id": "bld_001",
      "identifier": "101",
      "full_name": "Torre A - Apto 101",
      "type": "APARTMENT",
      "area_m2": 65.5,
      "coefficient": 0.0245,
      "created_at": "2024-01-10T09:00:00Z"
    },
    {
      "id": "unit_002",
      "building_id": "bld_001",
      "identifier": "P-01",
      "full_name": "Torre A - Parqueadero 01",
      "type": "PARKING",
      "created_at": "2024-01-10T09:15:00Z"
    }
  ]
}
```

```json
// data/unit_owners.json
{
  "ownerships": [
    {
      "id": "own_001",
      "unit_id": "unit_001",
      "user_id": "usr_002",
      "ownership_type": "PRINCIPAL_OWNER",
      "start_date": "2024-02-01",
      "end_date": null,
      "status": "ACTIVE"
    }
  ]
}
```

### 3. Zonas Comunes

```json
// data/common_areas.json
{
  "areas": [
    {
      "id": "area_001",
      "name": "Salón Social",
      "description": "Espacio amplio con capacidad para 50 personas",
      "capacity": 50,
      "images": ["https://placeholder.com/salon1.jpg"],
      "rental_cost": 0,
      "deposit_required": 50000,
      "cleanup_time_minutes": 120,
      "max_reservations_per_unit_monthly": 2,
      "operating_hours": {
        "monday": { "open": "08:00", "close": "22:00" },
        "tuesday": { "open": "08:00", "close": "22:00" },
        "wednesday": { "open": "08:00", "close": "22:00" },
        "thursday": { "open": "08:00", "close": "22:00" },
        "friday": { "open": "08:00", "close": "23:00" },
        "saturday": { "open": "09:00", "close": "23:00" },
        "sunday": "CLOSED"
      },
      "status": "ACTIVE",
      "created_at": "2024-01-12T10:00:00Z"
    }
  ]
}
```

```json
// data/reservations.json
{
  "reservations": [
    {
      "id": "res_001",
      "area_id": "area_001",
      "unit_id": "unit_001",
      "user_id": "usr_002",
      "requested_at": "2024-03-15T14:23:45Z",
      "start_datetime": "2024-03-20T18:00:00Z",
      "end_datetime": "2024-03-20T22:00:00Z",
      "status": "APPROVED",
      "deposit_receipt_uploaded_at": "2024-03-15T14:30:12Z",
      "deposit_receipt_url": "base64_or_mock_url",
      "approved_by": "usr_001",
      "approved_at": "2024-03-15T15:00:00Z",
      "deposit_status": "PENDING_RETURN"
    }
  ]
}
```

```json
// data/area_blocks.json
{
  "blocks": [
    {
      "id": "blk_001",
      "area_id": "area_001",
      "reason": "Mantenimiento preventivo de aires acondicionados",
      "start_datetime": "2024-03-25T08:00:00Z",
      "end_datetime": "2024-03-25T18:00:00Z",
      "created_by": "usr_001",
      "created_at": "2024-03-20T10:00:00Z",
      "affected_reservations": ["res_005", "res_006"],
      "notification_sent": true
    }
  ]
}
```

### 4. PQRs

```json
// data/pqr_categories.json
{
  "categories": [
    {
      "id": "cat_001",
      "type": "EMERGENCY",
      "name": "Emergencia - Fuga de agua/gas",
      "sla_hours": 2,
      "priority": "CRITICAL"
    },
    {
      "id": "cat_002",
      "type": "COMPLAINT_URGENT",
      "name": "Queja - Ruido nocturno",
      "sla_hours": 24,
      "priority": "HIGH"
    },
    {
      "id": "cat_003",
      "type": "REQUEST",
      "name": "Petición - Solicitud de documentos",
      "sla_hours": 120,
      "priority": "MEDIUM"
    }
  ]
}
```

```json
// data/pqr_tickets.json
{
  "tickets": [
    {
      "id": "PQR-2024-001",
      "user_id": "usr_002",
      "unit_id": "unit_001",
      "category_id": "cat_001",
      "subject": "Filtración en baño principal",
      "description": "Desde ayer en la noche hay una filtración constante...",
      "status": "IN_REVIEW",
      "priority": "CRITICAL",
      "created_at": "2024-03-22T08:15:30Z",
      "sla_deadline": "2024-03-22T10:15:30Z",
      "assigned_to": "usr_001",
      "rejection_count": 0,
      "csat_rating": null,
      "closed_at": null
    }
  ]
}
```

```json
// data/pqr_messages.json
{
  "messages": [
    {
      "id": "msg_001",
      "ticket_id": "PQR-2024-001",
      "sender_id": "usr_002",
      "sender_role": "OWNER",
      "message_type": "USER_MESSAGE",
      "content": "Adjunto foto de la filtración",
      "attachments": ["attachment_001"],
      "created_at": "2024-03-22T08:15:45Z",
      "read_at": "2024-03-22T08:20:00Z"
    },
    {
      "id": "msg_002",
      "ticket_id": "PQR-2024-001",
      "sender_id": "SYSTEM",
      "sender_role": "SYSTEM",
      "message_type": "SYSTEM_EVENT",
      "content": "El Administrador cambió el estado a 'En Revisión'",
      "created_at": "2024-03-22T08:20:00Z"
    },
    {
      "id": "msg_003",
      "ticket_id": "PQR-2024-001",
      "sender_id": "usr_001",
      "sender_role": "ADMIN",
      "message_type": "USER_MESSAGE",
      "content": "Ya contacté al plomero, llegará en 1 hora",
      "created_at": "2024-03-22T08:25:00Z",
      "read_at": null
    }
  ]
}
```

---

## 📅 Plan de Implementación

### Fase 1: MVP Frontend (Mock) - 8 semanas

#### Sprint 1-2: Infraestructura Base (2 semanas)
- [x] Setup proyecto (Vite + React + TypeScript + TailwindCSS)
- [x] Configuración PWA (manifest, service worker, iconos)
- [x] Sistema de rutas (React Router v6)
- [x] Sistema de autenticación mock (LocalStorage + SessionStorage)
- [x] Componentes base (AppShell, Sidebar role-aware, Modal)
- [x] Sistema de Mock Data y servicios simulados (200-500ms delay)

**Entregable**: Aplicación instalable con login funcional (mock)

#### Sprint 3-4: Módulo 1 - Gestión Core (2 semanas)
- [x] Dashboard Administrador (resumen de unidades y métricas)
- [x] CRUD de Torres/Bloques
- [x] CRUD de Unidades (Apartamentos, Parqueaderos, Depósitos)
- [x] Auto-registro de propietarios con aprobación administrativa
- [x] Vinculación Propietario-Unidad en flujo de aprobación
- [x] Dashboard Propietario (vista de sus unidades y tickets)
- [ ] Perfil de usuario y preferencias

**Flujo de registro**: El propietario se auto-registra (`/register`) con datos personales → cuenta queda en estado `PENDING` → el administrador revisa en la tab "Pendientes", asigna unidades y aprueba → cuenta pasa a `ACTIVE`.

**Entregable**: Módulo Core completamente funcional con datos mock

#### Sprint 5-6: Módulo 2 - Zonas Comunes (2 semanas)
- [x] Catálogo de zonas comunes (cards con fotos)
- [x] Calendario de disponibilidad (mensual)
- [x] Flujo de solicitud de reserva
- [x] Simulación de carga de comprobantes (base64)
- [x] Dashboard de solicitudes pendientes (Admin)
- [x] Aprobación/Rechazo con justificación
- [x] Sistema de bloqueos por mantenimiento
- [x] Validación de restricciones (límites de uso, morosidad)
- [x] **Optimización UX Administración**: Panel inline sidebar para configuración, modal ampliado para nueva zona

**Entregable**: Módulo de Reservas funcional end-to-end con UX escalable

**Notas técnicas**:
- Modal component ahora soporta `size="md" | "lg"` para adaptarse a diferentes densidades de contenido
- Panel de configuración de áreas migrado de modal a sidebar sticky (desktop) / stackeado (mobile)
- Arquitectura de componentes escalable para futuros módulos con formularios complejos

[📄 Detalles de optimizaciones UX](./docs/resumen-optimizaciones-ux-administracion.md)

#### Sprint 7-8: Módulo 3 - PQR (2 semanas)
- [ ] Formulario de radicación (con adjuntos mock)
- [ ] Dashboard de tickets con semaforización SLA
- [ ] Visor BPMN del proceso
- [ ] Línea de tiempo unificada (chat + eventos)
- [ ] Protocolo de propuesta/aceptación/rechazo
- [ ] Simulación de cierre forzoso (3er rechazo)
- [ ] Modal de encuesta CSAT

**Entregable**: Sistema PQR completo con flujo BPMN visual

---

### Fase 2: Backend y Integraciones (Diferido)

**Alcance**:
- API REST con autenticación JWT
- Base de datos PostgreSQL
- Migraciones de datos mock → DB real
- WebSockets para chat en tiempo real
- Integración de emails (SendGrid)
- Integración de push notifications (FCM)
- Cloud storage (S3/Cloudinary)

**Duración estimada**: 6-8 semanas

---

### Fase 3: Módulos Adicionales (Diferido)

**Módulo 4: Comunicados**
- Creación de comunicados con rich text editor
- Segmentación de destinatarios
- Confirmación de lectura

**Módulo 5: Mantenimientos**
- Calendario de mantenimientos
- Ordenes de trabajo
- Registro fotográfico

**Duración estimada**: 4-6 semanas

---

## 🗺️ Roadmap

```
Q2 2024
├─ ✅ Definición de módulos (Documentación)
├─ ✅ Diseño de arquitectura inicial
└─ 🔄 MVP Frontend (En progreso)

Q3 2024
├─ 🎯 Finalización MVP Frontend con Mock
├─ 🧪 Testing con usuarios reales (Administradores y Propietarios)
└─ 📊 Recolección de feedback para ajustes

Q4 2024
├─ ⚙️ Desarrollo de Backend (API + DB)
├─ 🔗 Integración Frontend-Backend
└─ 🚀 Despliegue Fase 2 (Sistema completo funcional)

Q1 2025
├─ 📢 Módulo 4: Comunicados
├─ 🔧 Módulo 5: Mantenimientos
└─ 🎉 Lanzamiento versión 1.0 completa
```

---

## 🎨 Principios de Diseño

### UX/UI Guidelines

1. **Mobile-First**: Diseñar primero para móviles (90% de propietarios usarán smartphone)
2. **Accesibilidad**: WCAG 2.1 nivel AA mínimo (contraste, tamaño de fuentes, navegación por teclado)
3. **Feedback inmediato**: Loaders, toasts, confirmaciones visuales en cada acción
4. **Prevención de errores**: Validaciones en tiempo real, confirmaciones para acciones destructivas
5. **Lenguaje claro**: Evitar tecnicismos, usar lenguaje natural y colombiano

### Paleta de Colores (Propuesta)

```
Primary:    #2563EB (Blue 600) - Acciones principales, CTAs
Secondary:  #10B981 (Green 500) - Estados positivos, aprobaciones
Warning:    #F59E0B (Amber 500) - Advertencias, SLA en riesgo
Error:      #EF4444 (Red 500) - Errores, rechazos, vencimientos
Neutral:    #64748B (Slate 500) - Textos secundarios, bordes
```

### Componentes Clave

- **Timeline Component**: Reutilizable para PQR y futuras auditorías
- **Calendar Component**: Reutilizable para Reservas y Mantenimientos
- **Dashboard Cards**: Métricas visuales con iconos y tendencias
- **Modal System**: Confirmaciones, formularios, vistas detalladas
- **Toast Notifications**: Feedback no intrusivo de acciones

---

## 🧪 Testing Strategy (Fase 1)

### Testing Manual
- [ ] Checklist de casos de uso por módulo
- [ ] Testing en dispositivos reales (iOS Safari, Android Chrome)
- [ ] Testing de instalabilidad PWA
- [ ] Testing de flujos críticos (radicación PQR, reserva de zona)

### Testing Automatizado (Opcional en MVP)
- [ ] Unit tests (Vitest) para servicios mock
- [ ] Integration tests (React Testing Library) para componentes clave
- [ ] E2E tests (Playwright) para flujos completos

---

## 📄 Documentación Relacionada

- [Módulo 1: Gestión Core](./modulo1-gestion-core.md)
- [Módulo 2: Gestión de Zonas Comunes](./modulo2-gestion-zonas-comunes-reservas.md)
- [Módulo 3: Sistema PQR](./modulo3-gestion-radicacion-pqr.md)
- [Arquitectura de Sistema](./docs/arquitectura.md) *(Pendiente)*
- [Guía de Contribución](./CONTRIBUTING.md) *(Pendiente)*

---

## 🤝 Equipo y Roles

| Rol | Responsabilidad | Persona |
|-----|-----------------|---------|
| Product Owner | Definición de requisitos, priorización | TBD |
| Tech Lead | Arquitectura, decisiones técnicas | TBD |
| Frontend Developer | Implementación UI/UX | TBD |
| Backend Developer | API, DB, integraciones (Fase 2) | TBD |
| QA Tester | Testing manual, validación de flujos | TBD |

---

## 📞 Contacto y Soporte

- **Repositorio**: [GitHub - Condominium System](https://github.com/tu-org/condominium-system)
- **Documentación**: [Wiki del Proyecto](https://github.com/tu-org/condominium-system/wiki)
- **Issues/Bugs**: [GitHub Issues](https://github.com/tu-org/condominium-system/issues)

---

## 📜 Licencia

TBD (Definir si será Open Source o Propietario)

---

**Última actualización**: Marzo 2024  
**Versión del documento**: 1.0.0
