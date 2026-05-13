# Módulo 3 — Radicación y Gestión de PQR

**Estado**: Especificación validada · Sprint 7-8 en curso  
**Última actualización**: 2026-05-11  
**Reglas de negocio**: [BUSINESS_RULES.md §Módulo 5 PQR](../../BUSINESS_RULES.md)

---

## Propósito

Canal oficial y auditable de comunicación bidireccional entre propietarios y administración, con flujo de trabajo estandarizado basado en BPMN.

---

## Entidades del Dominio

### PqrTicket

```typescript
interface PqrTicket {
  id: string                   // "pqr-001"
  unit_id: string              // Unidad que radica
  user_id: string              // Usuario propietario
  category_id: string          // "cat_emergency" | "cat_complaint" | ...
  subject: string              // "Daño en la puerta de ascensor"
  description: string          // Descripción completa (min 20 chars)
  status: PqrStatus            // Ver tabla de estados
  priority: PqrPriority        // CRITICAL | HIGH | MEDIUM | LOW (hereda de categoría)
  created_at: string           // ISO timestamp
  sla_deadline: string         // created_at + category.sla_hours
  assigned_to?: string         // userId del admin responsable
  rejection_count: number      // 0 | 1 | 2 (máximo 2; 3er rechazo → FORCE_CLOSED)
  csat_rating?: number         // 1-5 (se llena al cerrar)
  closed_at?: string           // ISO timestamp del cierre
}
```

### PqrCategory

```typescript
interface PqrCategory {
  id: string
  type: 'EMERGENCY' | 'COMPLAINT_URGENT' | 'COMPLAINT' | 'REQUEST' | 'SUGGESTION'
  name: string
  sla_hours: number
  priority: PqrPriority
}
```

| Tipo | Nombre | SLA | Prioridad |
|------|--------|-----|-----------|
| `EMERGENCY` | Emergencia | 2h | CRITICAL |
| `COMPLAINT_URGENT` | Queja Urgente | 12h | HIGH |
| `COMPLAINT` | Queja | 48h | MEDIUM |
| `REQUEST` | Solicitud | 72h | MEDIUM |
| `SUGGESTION` | Sugerencia | 120h | LOW |

### PqrMessage

```typescript
interface PqrMessage {
  id: string
  ticket_id: string
  sender_id: string            // userId o "SYSTEM"
  sender_role: 'ADMIN' | 'OWNER' | 'SYSTEM'
  message_type: 'USER_MESSAGE' | 'SYSTEM_EVENT'
  content: string
  attachments?: string[]       // IDs de PqrAttachment
  created_at: string
  read_at?: string
}
```

Ejemplos de `SYSTEM_EVENT`:
- "Ticket creado por Juan Pérez"
- "Admin asignado al ticket"
- "Propietario rechazó propuesta (rechazo 1/2)"
- "Ticket cerrado a la fuerza (3er rechazo)"

### PqrAttachment

```typescript
interface PqrAttachment {
  id: string                // "att-001"
  ticket_id: string
  message_id?: string
  filename: string          // "daño_ascensor_1.jpg"
  mime_type: string
  data_base64: string       // Base64 simulado en Phase 1
  created_at: string
}
```

### PqrSurvey (CSAT)

```typescript
interface PqrSurvey {
  id: string                // "srv-001"
  ticket_id: string
  user_id: string
  rating: number            // 1-5 estrellas
  comment?: string
  created_at: string
}
```

---

## Estados del Ticket

| Estado | Descripción |
|--------|-------------|
| `OPEN` | Ticket creado, pendiente de revisión |
| `IN_REVIEW` | Admin inició revisión |
| `PENDING_OWNER` | Admin propuso solución, esperando respuesta del propietario |
| `RESOLVED_PENDING_ACCEPTANCE` | Propietario aceptó; admin confirma cierre |
| `CLOSED` | Cerrado correctamente, encuesta CSAT disponible |
| `FORCE_CLOSED` | Cerrado por sistema (3er rechazo o SLA vencido) |

### Transiciones de Estado

| De | A | Evento | Actor |
|----|---|--------|-------|
| `OPEN` | `IN_REVIEW` | Admin inicia revisión | Admin |
| `IN_REVIEW` | `PENDING_OWNER` | Admin propone solución | Admin |
| `PENDING_OWNER` | `RESOLVED_PENDING_ACCEPTANCE` | Propietario acepta | Owner |
| `PENDING_OWNER` | `OPEN` | Propietario rechaza (rejection_count < 2) | Owner |
| `PENDING_OWNER` | `FORCE_CLOSED` | 3er rechazo | Sistema |
| `RESOLVED_PENDING_ACCEPTANCE` | `CLOSED` | Admin confirma cierre | Admin |
| `*` | `FORCE_CLOSED` | SLA vencido | Sistema (Phase 2: scheduled task) |

---

## Flujo BPMN

```
START → Propietario Radica
         ↓
       OPEN
         ↓
       Admin Revisa → IN_REVIEW
         ↓
       Admin Propone Solución → PENDING_OWNER
         ↓
    ┌────┴────┐
    ↓         ↓
 ACEPTAR   RECHAZAR
    ↓         ↓
RESOLVED_  rejection_count++
PENDING_      ↓
ACCEPTANCE  ¿count < 2?
    ↓       ├─ SÍ → PENDING_OWNER
    ↓       └─ NO → FORCE_CLOSED
    ↓
Admin Cierra → CLOSED
    ↓
Propietario ve CSAT → FIN

// Paralelo en cualquier estado:
SLA vencido → FORCE_CLOSED → FIN
```

---

## Navegación y Rutas

### Propietario

| Ruta | Componente | Descripción |
|------|-----------|-------------|
| `/app/pqr` | `pqr-list-page.tsx` | Mis tickets (filtros: Abiertos, Cerrados, Rechazados) |
| `/app/pqr/new` | `pqr-new-page.tsx` | Crear nuevo ticket con adjuntos |
| `/app/pqr/:ticketId` | `pqr-detail-page.tsx` | Ver ticket + chat + acciones Aceptar/Rechazar |

### Administrador

| Ruta | Componente | Descripción |
|------|-----------|-------------|
| `/app/admin/pqr` | `pqr-admin-dashboard.tsx` | Dashboard con semaforización SLA |
| `/app/admin/pqr/:ticketId` | `pqr-admin-detail.tsx` | Detalle con timeline + chat |

### Componentes Compartidos

| Componente | Descripción |
|-----------|-------------|
| `PqrTimeline.tsx` | Timeline unificada: mensajes + eventos de sistema |
| `PqrStatusBadge.tsx` | Badge coloreado por status |
| `SLATrafficLight.tsx` | Indicador SLA: verde / ámbar / rojo |

---

## Reglas de Negocio

Reglas completas en [BUSINESS_RULES.md §Módulo 5 PQR](../../BUSINESS_RULES.md). Resumen:

### Crear ticket
- Asunto: mínimo 5 caracteres
- Descripción: mínimo 20 caracteres
- Categoría obligatoria
- Máximo 5 adjuntos por ticket, 10 MB total

### Aceptar / Rechazar
- Propietario solo actúa cuando `status === 'PENDING_OWNER'`
- Rechazo 1 y 2: ticket vuelve a `OPEN`
- Rechazo 3: `FORCE_CLOSED` automático

### SLA Traffic Light
- Verde: ≥ 50% del tiempo restante
- Ámbar: 30–49% del tiempo restante
- Rojo: < 30% del tiempo restante o vencido

### Cierre automático (Phase 2)
- Sin respuesta del propietario en 7 días desde `PENDING_OWNER` → `FORCE_CLOSED`

---

## SLA por Categoría

| Categoría | SLA | Cálculo |
|-----------|-----|---------|
| Emergencia | 2h | `created_at + 2h` |
| Queja Urgente | 12h | `created_at + 12h` |
| Queja | 48h | `created_at + 48h` |
| Solicitud | 72h | `created_at + 72h` |
| Sugerencia | 120h | `created_at + 120h` |

---

## Cobertura de Datos Mock

Los datos de prueba deben cubrir:
- Al menos un ticket en cada estado (`OPEN`, `IN_REVIEW`, `PENDING_OWNER`, `RESOLVED_PENDING_ACCEPTANCE`, `CLOSED`, `FORCE_CLOSED`)
- Un ticket con `rejection_count = 1` y otro con `rejection_count = 2`
- Un ticket cerrado con CSAT completada y otro sin completar
- SLA próximo a vencer (rojo) y SLA holgado (verde)
- Al menos un adjunto simulado en base64

---

## Decisiones de Diseño Pendientes (Validar antes de Sprint 7)

1. **Timeline**: ¿fecha/hora siempre visible o solo en hover?
2. **Adjuntos**: ¿preview miniatura de imágenes o solo nombre de archivo?
3. **Asignación**: ¿admin se asigna explícitamente o asignación automática?
4. **Badge de notificación**: ¿indicador visual en sidebar para tickets nuevos?
5. **Búsqueda admin**: ¿filtro por asunto, número de ticket, propietario?
6. **Categorías**: ¿editables por admin o fijas?
7. **Prioridad visual**: ¿badge de prioridad además del SLA en la lista?
8. **Historial de rechazos**: ¿mostrar "Rechazado 1/2" en el badge del ticket?

---

## Archivos Clave

```
src/pages/pqr/
├── pqr-list-page.tsx
├── pqr-new-page.tsx
└── pqr-detail-page.tsx

src/pages/admin/
├── pqr-admin-dashboard.tsx
└── pqr-admin-detail.tsx

src/components/pqr/
├── PqrTimeline.tsx
├── PqrStatusBadge.tsx
└── SLATrafficLight.tsx

src/services/pqr.service.ts
src/mocks/data/pqr_tickets.json
src/mocks/data/pqr_messages.json
src/mocks/data/pqr_attachments.json
src/mocks/data/pqr_surveys.json
src/mocks/data/pqr_categories.json
```
