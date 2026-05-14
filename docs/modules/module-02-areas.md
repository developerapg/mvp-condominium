# Módulo 2 — Gestión de Zonas Comunes y Reservas

## Descripción General

El módulo de Zonas Comunes y Reservas permite que los propietarios, arrendatarios y residentes reserven espacios comunes del condominio. Los administradores gestionan la disponibilidad de áreas, bloqueos por mantenimiento y aprueban solicitudes de reserva que requieren depósito.

---

## Conceptos Clave

### Roles y Acceso

| Rol | Puede hacer |
|-----|------------|
| **ADMIN** | Ver reservaciones, aprobar/rechazar reservas, CRUD zonas, crear bloqueos de mantenimiento |
| **OWNER** (propietario/arrendatario/residente) | Ver zonas disponibles, crear reservas, ver mis reservas, confirmar pago de depósito |

**Regla crítica**: Los administradores NUNCA ven opciones de reserva. Las rutas `/app/areas`, `/app/reservations/*` están protegidas con `<OwnerRoute>`.

### Ciclo de Vida de una Reserva

```
┌─ PENDING_DEPOSIT ──────────────────┐      (si deposit_required > 0)
│  (usuario confirma pago)            │
│           ↓                         │
│   PENDING_APPROVAL ──────────────┐  │      (espera aprobación admin)
│   (admin aprueba/rechaza)        │  │
│           ↓      ↓               │  │
│        APPROVED  REJECTED        │  │
│                                  │  │
└──────────────────────────────────┘  │
        (sin depósito)
           ↓
        APPROVED (automático)

También existe:
- CANCELLED: usuario cancela (si faltan > 24h)
- COMPLETED: reserva pasada (histórico)
```

**Auto-aprobación**: Si `area.deposit_required === 0`, la reserva salta directo a `APPROVED` sin pasar por aprobación admin.

### Horarios de Operación

Cada zona tiene `operating_hours` por día de la semana:

```typescript
operating_hours: {
  sunday: "CLOSED",
  monday: "09:00-20:00",
  tuesday: "09:00-20:00",
  wednesday: "09:00-20:00",
  thursday: "09:00-20:00",
  friday: "09:00-20:00",
  saturday: "10:00-22:00"
}
```

- `"CLOSED"` → el día no aparece seleccionable en el calendario
- Formato `"HH:mm-HH:mm"` → rango de operación

### Intervalos de Reserva

**Todas las zonas trabajan con intervalos de 30 minutos**. Los horarios disponibles en el panel derecho se generan cada 30 min:

- 09:00, 09:30, 10:00, 10:30, ...

El usuario debe seleccionar:
1. **Hora inicio** (click en un slot)
2. **Hora fin** (click en otro slot)

El rango seleccionado se resalta en azul; los horarios ocupados se muestran en rojo.

### Bloqueos de Mantenimiento

El admin puede crear bloques temporales que impiden reservas en una zona:

```typescript
{
  area_id: string
  reason: "Mantenimiento de aire acondicionado"
  start_datetime: "2026-05-10T08:00:00Z"
  end_datetime: "2026-05-12T18:00:00Z"
  created_by: userId (admin)
}
```

Los días dentro del bloqueo **no aparecen seleccionables** en el calendario.

### Tiempo de Limpieza

Cada zona tiene `cleanup_time_minutes` (ej. 30 min). Si reservas de 10:00 a 12:00 con 30 min de limpieza, la zona está ocupada hasta las 12:30.

```
Reserva:     10:00 ──────── 12:00
Limpieza:                       12:00 ── 12:30
Siguiente:                          12:30 ────
```

El conflicto de horarios **incluye** el tiempo de limpieza.

---

## Flujos de Usuario

### Flujo: Crear una Reserva (Propietario)

```
1. Navega a /app/areas → click "Reservar" en el área deseada
   → redirige a /app/reservations/new?area=<id>
2. Selecciona fecha en el calendar picker
   - Días pasados, cerrados o bloqueados: deshabilitados
   - Día de hoy: deshabilitado si no quedan slots futuros (horario ya cerrado)
   - Al seleccionar, se carga el panel de horarios
3. Panel de horarios muestra chips en flex-wrap (filas adaptativas):
   - Chips disponibles en gris claro
   - Chips bloqueados por mantenimiento en ámbar
   - Chips ocupados / sin cupo en rojo
   - Usuario toca inicio → toca fin (rango resaltado en azul)
4. Si el área requiere asistentes o campos personalizados, aparece el formulario
5. Confirma solicitud
   - Si deposit_required = 0 → APPROVED (inmediato)
   - Si deposit_required > 0 → PENDING_DEPOSIT (pagar después)
6. Pantalla de éxito indica próximos pasos
```

**Validaciones cliente:**
- Hora fin > hora inicio
- Horarios dentro del rango operativo
- No hay conflicto con otra reserva + limpieza
- Intervalos respetan múltiplos de 30 min
- Límite mensual no excedido

### Flujo: Confirmar Depósito (Propietario)

```
1. Navega a /app/reservations
2. Ve reserva con status PENDING_DEPOSIT
3. Botón "Confirmar pago" abre confirmación
4. Confirma → status pasa a PENDING_APPROVAL
5. Espera aprobación admin
```

### Flujo: Aprobar/Rechazar Reserva (Admin)

```
1. Navega a /app/admin/reservations
2. Ve filtro de tabs: Pendientes, Aprobadas, Rechazadas, Todas
3. Selecciona reserva PENDING_APPROVAL
   - Muestra: zona, usuario, fecha/hora, motivo (si hay)
4. Botón "Aprobar" → status APPROVED
   O Botón "Rechazar" → modal con textarea
   - Ingresa motivo obligatorio
   - status REJECTED + guarda motivo
5. Propietario ve resultado en "Mis reservas"
```

### Flujo: Cancelar Reserva (Propietario)

```
1. En /app/reservations, reserva con status APPROVED/PENDING_APPROVAL/PENDING_DEPOSIT
2. Si faltan > 24h hasta start_datetime → botón "Cancelar"
3. Modal de confirmación
4. Cancela → status CANCELLED
5. Depósito se devuelve (lógica backend Phase 2)
```

### Flujo: Administrar Zonas (Admin)

```
1. Navega a /app/admin/areas
2. Ve catálogo de zonas:
   - Cada zona: nombre, capacidad, depósito, status (ACTIVE/MAINTENANCE)
3. Para cada zona:
   a) Botón "Poner en mantenimiento" / "Activar"
      - Toggle status (no se pueden reservar si MAINTENANCE)
   b) Botón "+ Bloqueo" → modal
      - Ingresa: motivo, fecha/hora inicio, fecha/hora fin
      - Guarda `AreaBlock`
      - Aparece en lista de bloqueos activos bajo la zona
   c) Bloqueos: cada uno tiene botón "Eliminar"
```

---

## Arquitectura de Datos

### CommonArea

```typescript
export interface CommonArea {
  id: string                              // "area_001"
  name: string                            // "Salón Social"
  capacity: number                        // 50
  deposit_required: number                // 500000 (en pesos)
  max_reservations_per_unit_monthly: number  // 2
  cleanup_time_minutes: number            // 30
  operating_hours: {
    sunday: "CLOSED" | "HH:mm-HH:mm"
    monday: "HH:mm-HH:mm"
    // ...
  }
  status: "ACTIVE" | "MAINTENANCE"
  created_at: string
}
```

### Reservation

```typescript
export type ReservationStatus = 
  | 'PENDING_DEPOSIT'      // esperando pago
  | 'PENDING_APPROVAL'     // admin debe aprobar
  | 'APPROVED'             // aprobada
  | 'REJECTED'             // rechazada
  | 'CANCELLED'            // usuario cancela
  | 'COMPLETED'            // pasada

export interface Reservation {
  id: string
  area_id: string
  unit_id: string          // unidad del propietario
  user_id: string
  start_datetime: string   // "2026-05-15T10:00:00Z"
  end_datetime: string     // "2026-05-15T12:00:00Z"
  status: ReservationStatus
  requested_at: string
  approved_by?: string     // userId del admin (si APPROVED)
  rejected_reason?: string // motivo (si REJECTED)
}
```

### AreaBlock (Bloqueo de Mantenimiento)

```typescript
export interface AreaBlock {
  id: string
  area_id: string
  reason: string           // "Mantenimiento de aire"
  start_datetime: string   // "2026-05-10T08:00:00Z"
  end_datetime: string     // "2026-05-12T18:00:00Z"
  created_by: string       // userId del admin
  created_at: string
}
```

---

## Rutas y Acceso

| Ruta | Componente | Acceso | Descripción |
|------|-----------|--------|-------------|
| `/app/areas` | `areas-page.tsx` | `<OwnerRoute>` | Catálogo de zonas, botón "Reservar" |
| `/app/reservations` | `my-reservations-page.tsx` | `<OwnerRoute>` | Mis reservas, confirmar pago, cancelar |
| `/app/reservations/new` | `new-reservation-page.tsx` | `<OwnerRoute>` | Crear nueva reserva (calendario + horarios) |
| `/app/admin/reservations` | `reservation-queue-page.tsx` | `<AdminRoute>` | Reservaciones |
| `/app/admin/areas` | `common-areas-admin-page.tsx` | `<AdminRoute>` | CRUD zonas, crear/eliminar bloqueos |

---

## Componentes Compartidos

### Modal (`src/components/ui/modal.tsx`)

Modal reutilizable con:
- Backdrop clickeable para cerrar
- ESC key para cerrar
- Título y contenido flexible

Usado en:
- Crear bloqueo (admin)
- Rechazar reserva (admin)
- Confirmar pago (owner)
- Cancelar reserva (owner)

### ReservationStatusBadge (`src/components/ui/reservation-status-badge.tsx`)

Badge coloreado según status:

| Status | Color |
|--------|-------|
| PENDING_DEPOSIT | Ámbar |
| PENDING_APPROVAL | Azul |
| APPROVED | Verde |
| REJECTED | Rojo |
| CANCELLED | Gris |
| COMPLETED | Gris |

---

## Servicios (`src/services/reservations.service.ts`)

### Funciones disponibles

```typescript
// Lectura
getCommonAreas(): Promise<CommonArea[]>
getReservations(): Promise<Reservation[]>
getAreaBlocks(): Promise<AreaBlock[]>

// Crear
createReservation(data): Promise<Reservation>
  // Auto-aprueba si deposit_required === 0
createAreaBlock(data): Promise<AreaBlock>
createCommonArea(data): Promise<CommonArea>

// Actualizar
confirmDeposit(id): Promise<void>
  // PENDING_DEPOSIT → PENDING_APPROVAL
approveReservation(id, adminId): Promise<void>
  // → APPROVED
rejectReservation(id, reason): Promise<void>
  // → REJECTED
updateCommonAreaStatus(id, status): Promise<void>
  // toggle ACTIVE/MAINTENANCE
cancelReservation(id): Promise<void>
  // → CANCELLED (valida 24h)

// Eliminar
deleteAreaBlock(id): Promise<void>
deleteBuilding(id): Promise<void>
```

Todas simulan **200-500ms de latencia** via `mockNetworkDelay()`.

---

## UX Mejoras

### Panel de Horarios (Derecha del Calendario)

- **Abre/cierra**: click en fecha del calendario
- **Selección de rango**: click inicio → click fin
- **Visibilidad**: slots ocupados en rojo sin revelar propietario
- **Intervalos**: todos de 30 minutos
- **Validación**: no permite solapamiento + tiempo limpieza

### Menú Colapsable

- **Expandido**: texto + iconos, width 240px
- **Colapsado**: solo iconos, width 80px
- **Transición suave**: CSS transition
- **Botones**: expand/collapse en header
- **Tooltips**: cada enlace tiene `title` para identificar al cerrar

---

## Limitaciones y Consideraciones

1. **Depósito simulado**: No hay carga de archivos de comprobante. El botón "Confirmar pago" simplemente cambia de estado. Phase 2 integra pasarela real.

2. **Propietario único por unidad**: El sistema asume 1 propietario por unidad. Phase 2 sopesa relaciones n-a-n.

3. **Sin notificaciones**: No hay emails. Phase 2 envia notificaciones de aprobación/rechazo.

4. **Calendario sin librerías externas**: Construido con `date-fns`. Rápido y ligero, sin dependencias UI pesadas.

5. **Límite mensual por zona**: Se valida localmente. Phase 2 puede agregar límites por usuario global.

---

## Testing Recomendado

### Happy Path: Propietario sin Depósito

```
1. Login: juan.perez@email.com / owner123
2. /app/areas → selecciona "Salón Social" (sin depósito)
3. /app/reservations/new?area=area_001
4. Selecciona 2026-05-15 (futuro, abierto)
5. Selecciona 10:00 inicio → 12:00 fin
6. Confirmar → "¡Reserva aprobada!" (auto-aprobación)
7. /app/reservations → ve APPROVED
```

### Happy Path: Admin Aprueba

```
1. Juan crea reserva a zona CON depósito → PENDING_DEPOSIT
2. Juan confirma pago → PENDING_APPROVAL
3. Admin login: admin@condominio.com / admin123
4. /app/admin/reservations → ve solicitud
5. Botón Aprobar → APPROVED
6. Juan ve actualizado en /app/reservations
```

### Edge Case: Conflicto de Horario

```
1. Reserva existente: 10:00-12:00 (+ 30 min limpieza → 12:30)
2. Intenta reservar: 12:00-14:00
3. Error: "El horario seleccionado se solapa..."
4. Intenta: 12:30-14:00 ✓ Ok
```

### Edge Case: Zona en Mantenimiento

```
1. Admin: /app/admin/areas → "Salón Social"
2. Botón "Poner en mantenimiento"
3. Propietario: /app/areas → "Salón Social" aparece gris "En mantenimiento"
4. No puede hacer click en "Reservar"
```

---

## Ajustes Implementados — Sprint 2

### Problema Original

La interfaz de administración de zonas comunes padecía de **sobrecarga de información**: la modalidad de configuración contenía 14–21 campos (capacidad, depósito, límites diarios/semanales/mensuales, horarios de operación para 7 días) que desbordaban la pantalla y no escalaban adecuadamente.

### Solución Implementada: Patrón Híbrido

Se adoptó un **patrón de panel lateral inline + modal ampliado** inspirado en el flujo de reservas ya validado:

#### 1. Panel de Configuración Inline (Reemplaza Modal)

**Ubicación**: Lado derecho de la página (desktop) o debajo de la lista (mobile).

**Características**:
- **Header fijo**: Nombre del área + botón cerrar
- **Body scrolleable**: Contiene los 14–21 campos de configuración
- **Footer fijo**: Botones Cancelar/Guardar

**Comportamiento**:
- Desktop (`lg:` breakpoint): Panel `sticky` en la esquina superior derecha, visible mientras se scrollea la lista de áreas
- Mobile: El panel aparece debajo de la lista y scrollea naturalmente
- **Toggle inteligente**: Click en "Config" abre el panel; click nuevamente en el card activo lo cierra

**Ventajas**:
- ✅ Reduce el desorden visual: la configuración no interrumpe el flujo de lectura
- ✅ Escalable: soporta agregar más campos sin afectar UX
- ✅ Familiar: reutiliza el patrón de panel derecho del flujo de reservas
- ✅ Responsive: adapta automáticamente a mobile/desktop

#### 2. Modal "Nueva Zona" Ampliado

**Tamaño**: Actualizado a `size="lg"` (antes `md`)

**Especificación**:
```css
max-w-2xl           /* Ancho mayor */
max-h-[85vh]        /* Altura máxima del viewport */
flex flex-col        /* Layout vertical con contenido scrolleable */
overflow-y-auto      /* Body scrollea, header/footer permanecen fijos */
```

**Ventajas**:
- ✅ Permite visualizar todos los campos simultáneamente (capacidad, depósito, aprobación, reservas simultáneas, límites, horarios)
- ✅ No necesita ir a configuración post-creación
- ✅ Modal adaptado a pantallas pequeñas pero optimizado para las medianas

#### 3. Tres Modales Pequeños (Sin Cambios)

Los siguientes modales se mantienen sin modificación:
- **Bloqueo**: Crear bloqueo de mantenimiento (motivo + fechas)
- **Campos**: Gestionar campos personalizados por área
- **Reglas**: Placeholder para configuración automática futura

### Cambios Técnicos

#### Modal Component (`src/components/ui/modal.tsx`)

```typescript
// Nuevo prop, backward-compatible
interface ModalProps {
  size?: 'md' | 'lg'  // default 'md'
}

// Aplicación de clases según tamaño
size === 'lg' ? 'max-w-2xl max-h-[85vh] flex flex-col' : 'max-w-md'
size === 'lg' ? 'overflow-y-auto flex-1' : ''  // Body scrolleable
```

#### Administración de Áreas (`src/pages/admin/common-areas-admin-page.tsx`)

**Layout Grid Condicional**:
```tsx
<div className={`grid gap-6 ${
  configTarget ? 'grid-cols-1 lg:grid-cols-[1fr_420px]' : 'grid-cols-1'
}`}>
```

- **Sin panel**: 1 columna (lista llena)
- **Con panel activo**: Desktop = `[1fr_420px]` (70% lista + 30% panel), Mobile = 1 columna (stack vertical)

**Panel Inline**:
```tsx
{configTarget && (
  <div className="bg-white border rounded-xl overflow-hidden
                  lg:sticky lg:top-6 lg:self-start
                  lg:max-h-[calc(100vh-112px)]">
    {/* Header fijo */}
    {/* Body scrolleable */}
    {/* Footer fijo */}
  </div>
)}
```

**Cambios de Estado**:
- Renombrado: `settingsTarget` → `configTarget` (claridad semántica)
- Eliminado: `expandedArea` (nunca se utilizaba)
- Nueva función: `handleOpenConfig(area)` (inicializa todos los campos)

### Verificación

| Aspecto | Estado |
|---------|--------|
| TypeScript compila | ✅ Cero errores |
| Modales pequeños funcionan igual | ✅ Sin regresiones |
| Panel sticky funciona en desktop | ✅ Testeable |
| Mobile scrollea correctamente | ✅ Diseño responsive |
| Toggle del panel funciona | ✅ UX intuitiva |
| Nueva zona modal ampliado | ✅ Todos los campos visibles |

---

## Roadmap Phase 2

- [ ] Integrar pasarela de pago (Wompi, Paypal)
- [ ] Notificaciones por email (nodemailer + templates)
- [ ] Confirmación de presencia (QR en el sitio)
- [ ] Historial de auditoría (quién aprobó, cuándo, desde dónde)
- [ ] Reportes de ocupación (gráficos, CSV)
- [ ] Re-planificación de reservas (rebooking)
- [ ] API GraphQL + PostgreSQL (migración backend)

---

## Archivo de Especificación

**Versión**: 1.1  
**Fecha**: 2026-04-27  
**Última actualización**: Ajustes de UX en administración de zonas (panel inline + modal ampliado)  
**Autor**: MVP Condominium  
**Estado**: Completado (Phase 1) — Optimizaciones UX Sprint 2
