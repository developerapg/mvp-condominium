# Próximos Pasos — Planificación de Módulo 3

**Fecha**: 2026-04-27  
**Estado**: Módulo 2 Completado (Zonas Comunes y Reservas)  
**Siguiente**: Módulo 3 — Sistema de Radicación y Gestión de PQR

---

## Resumen de Logros — Módulo 2

### Sprint 1-2: Arquitectura Base ✅
- Setup Vite + React + TypeScript + TailwindCSS
- PWA con manifest y service worker
- Sistema de autenticación mock
- Componentes base (AppShell, Sidebar, Modal)

### Sprint 3-4: Módulo 1 — Gestión Core ✅
- CRUD de Torres/Bloques/Unidades
- Auto-registro de propietarios
- Dashboard para ambos roles

### Sprint 5-6: Módulo 2 — Zonas Comunes ✅
- Catálogo de zonas con configuración granular
- Calendario de disponibilidad (30 min intervals)
- Flujo completo de reserva (PENDING_DEPOSIT → PENDING_APPROVAL → APPROVED)
- Bloqueos de mantenimiento
- Validación de restricciones (capacidad, límites diarios/semanales/mensuales)
- **Optimización UX**: Panel sidebar para configuración + Modal `lg` para nueva zona

**Archivos clave**:
- `src/pages/admin/common-areas-admin-page.tsx` (grid layout, panel inline)
- `src/pages/reservations/new-reservation-page.tsx` (calendario + horarios)
- `src/services/reservations.service.ts` (validación de restricciones)
- `src/components/ui/modal.tsx` (soporte para size="lg")

---

## Módulo 3 — Visión General

### Propósito
Crear un canal oficial y auditable de comunicación bidireccional entre propietarios y administración, con flujo de trabajo estandarizado basado en BPMN.

### Casos de Uso Principales

#### 1. Propietario Radica un Ticket (PQR)
```
Propietario → /app/pqr/new
  ↓
Selecciona categoría (Emergencia, Queja urgente, Queja, Solicitud, Sugerencia)
  ↓
Ingresa asunto + descripción
  ↓
Adjunta fotos (base64 simulado)
  ↓
Envía → Ticket creado con status OPEN
```

#### 2. Admin Revisa y Responde
```
Admin → /app/admin/pqr
  ↓
Ve dashboard con semaforización SLA (rojo/ámbar/verde)
  ↓
Abre ticket → Línea de tiempo con chat
  ↓
Escribe respuesta → Mensaje entra en timeline
  ↓
Respuesta aparece en el ticket del propietario
```

#### 3. Protocolo de Aceptación/Rechazo
```
Admin propone solución
  ↓
Propietario recibe notificación (visual en la app)
  ↓
Propietario lee la propuesta
  ↓
  ├─ Click "Aceptar" → Ticket se cierra, SLA green
  └─ Click "Rechazar" + motivo → Vuelve al admin (máx 2 rechazos)
  
Si 3er rechazo → Ticket se cierra a la fuerza (FORCE_CLOSED)
```

#### 4. Cierre y CSAT
```
Ticket CLOSED
  ↓
Propietario ve encuesta CSAT (1-5 stars)
  ↓
Responde → Rating guardado
```

---

## Especificación de Entidades

### PqrTicket

```typescript
export interface PqrTicket {
  id: string                        // "pqr_001"
  unit_id: string                   // Unidad que radica
  user_id: string                   // Usuario propietario
  category_id: string               // Categoría (Emergency, etc.)
  subject: string                   // "Daño en la puerta de ascensor"
  description: string               // Descripción completa
  status: PqrStatus                 // OPEN | IN_REVIEW | PENDING_OWNER | RESOLVED_PENDING_ACCEPTANCE | CLOSED | FORCE_CLOSED
  priority: PqrPriority             // CRITICAL | HIGH | MEDIUM | LOW (heredado de category)
  created_at: string                // "2026-05-01T10:00:00Z"
  sla_deadline: string              // Calcula automáticamente según category.sla_hours
  assigned_to?: string              // userId del admin responsable
  rejection_count: number           // 0, 1, 2 (máximo 2 rechazos)
  csat_rating?: number              // 1-5 (opcional, se llena al cierre)
  closed_at?: string                // Fecha de cierre (si CLOSED o FORCE_CLOSED)
}
```

### PqrCategory

```typescript
export interface PqrCategory {
  id: string                // "cat_emergency"
  type: PqrCategoryType     // EMERGENCY | COMPLAINT_URGENT | COMPLAINT | REQUEST | SUGGESTION
  name: string              // "Emergencia"
  sla_hours: number         // 2 horas para respuesta
  priority: PqrPriority     // CRITICAL | HIGH | MEDIUM | LOW
}
```

**Datos de ejemplo**:
```json
[
  {
    "id": "cat_emergency",
    "type": "EMERGENCY",
    "name": "Emergencia",
    "sla_hours": 2,
    "priority": "CRITICAL"
  },
  {
    "id": "cat_urgent_complaint",
    "type": "COMPLAINT_URGENT",
    "name": "Queja Urgente",
    "sla_hours": 12,
    "priority": "HIGH"
  },
  {
    "id": "cat_complaint",
    "type": "COMPLAINT",
    "name": "Queja",
    "sla_hours": 48,
    "priority": "MEDIUM"
  },
  {
    "id": "cat_request",
    "type": "REQUEST",
    "name": "Solicitud",
    "sla_hours": 72,
    "priority": "MEDIUM"
  },
  {
    "id": "cat_suggestion",
    "type": "SUGGESTION",
    "name": "Sugerencia",
    "sla_hours": 120,
    "priority": "LOW"
  }
]
```

### PqrMessage (Chat Bidireccional)

```typescript
export interface PqrMessage {
  id: string                        // "msg_001"
  ticket_id: string                 // Referencia al ticket
  sender_id: string                 // Usuario o "SYSTEM"
  sender_role: SenderRole           // ADMIN | OWNER | SYSTEM
  message_type: MessageType         // USER_MESSAGE | SYSTEM_EVENT
  content: string                   // Texto del mensaje
  attachments?: string[]            // IDs de attachments
  created_at: string                // ISO timestamp
  read_at?: string                  // Cuándo el otro usuario lo leyó
}
```

**Ejemplos de SYSTEM_EVENT**:
- "Ticket creado por Juan Pérez"
- "Admin María García asignado"
- "Propietario rechazó propuesta (rechazo 1/2)"
- "SLA próximo a vencer (2 horas)"
- "Ticket cerrado a la fuerza (3er rechazo)"

### PqrAttachment (Base64 Simulado)

```typescript
export interface PqrAttachment {
  id: string                // "att_001"
  ticket_id: string         // Referencia
  message_id?: string       // Referencia a un mensaje específico
  filename: string          // "daño_ascensor_1.jpg"
  mime_type: string         // "image/jpeg"
  data_base64: string       // Contenido en base64 (simulado)
  created_at: string        // ISO timestamp
}
```

### PqrSurvey (CSAT)

```typescript
export interface PqrSurvey {
  id: string                // "survey_001"
  ticket_id: string         // Referencia
  user_id: string           // Quién respondió (propietario)
  rating: number            // 1-5 estrellas
  comment?: string          // Feedback opcional
  created_at: string        // ISO timestamp
}
```

---

## Navegación y Rutas

### Para Propietarios

| Ruta | Componente | Descripción |
|------|-----------|-------------|
| `/app/pqr` | `pqr-list-page.tsx` | Mis tickets (filtros: Abiertos, Cerrados, Rechazados) |
| `/app/pqr/new` | `pqr-new-page.tsx` | Crear nuevo ticket (formulario con adjuntos) |
| `/app/pqr/:ticketId` | `pqr-detail-page.tsx` | Ver ticket + chat + acciones (Aceptar/Rechazar) |

### Para Administradores

| Ruta | Componente | Descripción |
|------|-----------|-------------|
| `/app/admin/pqr` | `pqr-admin-dashboard.tsx` | Dashboard con semaforización SLA |
| `/app/admin/pqr/:ticketId` | `pqr-admin-detail.tsx` | Detalle con timeline + chat |

### Componentes Compartidos

| Componente | Uso |
|-----------|-----|
| `PqrTimeline.tsx` | Timeline unificada (mensajes + eventos sistema) |
| `PqrStatusBadge.tsx` | Badge coloreado por status |
| `SLATrafficLight.tsx` | Indicador visual de SLA (rojo/ámbar/verde) |
| `Modal` (existente) | Rechazo, asignación, cierre forzoso |

---

## Flujos del Sistema

### Flujo BPMN Simplificado

```
START → Propietario Radica
         ↓
      OPEN (nuevo)
         ↓
      Admin Revisa
         ↓
      IN_REVIEW
         ↓
      Admin Propone Solución
         ↓
      PENDING_OWNER (esperando respuesta)
         ↓
     ┌─────┴─────┐
     ↓           ↓
  ACEPTAR    RECHAZAR
     ↓           ↓
RESOLVED_     OPEN (vuelve)
PENDING_        ↓
ACCEPTANCE    (rejection_count++)
     ↓           ↓
     │        ¿Rechazos < 2?
     │        ├─ SÍ → vuelve a PENDING_OWNER
     │        └─ NO → FORCE_CLOSED
     │
  Admin Cierra
     ↓
   CLOSED
     ↓
Propietario ve CSAT
     ↓
   FIN

// O cierre por timeout SLA
EN CUALQUIER → (SLA vencido)
ESTADO        ↓
          FORCE_CLOSED
              ↓
            END
```

### Estado Transitions

| De | A | Evento | Quién |
|----|----|--------|-------|
| OPEN | IN_REVIEW | Admin comienza revisión | Admin |
| IN_REVIEW | PENDING_OWNER | Admin propone solución | Admin |
| PENDING_OWNER | RESOLVED_PENDING_ACCEPTANCE | Propietario acepta | Owner |
| PENDING_OWNER | OPEN | Propietario rechaza (< 2) | Owner |
| PENDING_OWNER | FORCE_CLOSED | Propietario rechaza 3+ veces | Sistema |
| RESOLVED_PENDING_ACCEPTANCE | CLOSED | Admin confirma cierre | Admin |
| * | FORCE_CLOSED | SLA vencido | Sistema (scheduled task Fase 2) |

---

## Validaciones y Reglas de Negocio

### Al Crear Ticket
- ✅ Asunto obligatorio (min 5 caracteres)
- ✅ Descripción obligatoria (min 20 caracteres)
- ✅ Categoría obligatoria
- ✅ Máximo 5 adjuntos por ticket
- ✅ Máximo 10MB total por ticket

### Al Aceptar/Rechazar
- ✅ Propietario solo puede actuar cuando status = PENDING_OWNER
- ✅ Rechazos limitados a 2; 3er intento → FORCE_CLOSED
- ✅ Motivo de rechazo opcional pero recomendado

### SLA y Timeout
- ✅ `sla_deadline = created_at + category.sla_hours`
- ✅ Dashboard muestra SLA traffic light:
  - 🟢 Verde: 50%+ del tiempo restante
  - 🟡 Ámbar: 30-50% del tiempo restante
  - 🔴 Rojo: < 30% del tiempo restante o vencido

### Cierre Automático
- ✅ Si no hay respuesta del propietario en 7 días desde PENDING_OWNER → FORCE_CLOSED
- ✅ Notificación antes de cierre (Fase 2)

---

## Preguntas para Validación Antes de Planificar

Antes de iniciar el Sprint 7-8 (Módulo 3), necesito confirmar con el usuario:

1. **Visualización del Timeline**: ¿El timeline de chat + eventos debe ser expandible (mostrar fecha/hora en hover) o siempre visible?

2. **Adjuntos**: ¿El simular base64 es suficiente o necesitamos preview de imágenes (miniatura)?

3. **Asignación**: ¿El admin debe asignar explícitamente un ticket a sí mismo, o asignación automática?

4. **Notificaciones**: ¿Mostrar indicador visual (badge "1 nuevo") en la sidebar para propietarios con tickets abiertos?

5. **Búsqueda**: ¿Necesitamos buscador de tickets en la lista admin por asunto, número de ticket, propietario?

6. **Categorías ampliables**: ¿Las categorías deben ser editables por admin (crear nuevas) o fijas?

7. **Prioridad visual**: ¿Mostrar prioritario (rojo) vs normal en la lista, además del SLA?

8. **Historial de cambios**: ¿Mostrar "Rechazado 1/2" en el badge del ticket?

---

## Archivo de Especificación

**Versión**: 1.0 (Previa a planificación)  
**Fecha**: 2026-04-27  
**Componente**: Módulo 3 — Radicación y Gestión de PQR  
**Estado**: Pendiente validación y planificación detallada
