# BUSINESS_RULES.md

Fuente de verdad para las reglas de negocio del sistema. **Siempre leer este archivo antes de crear o modificar lógica de cualquier módulo.** Las reglas aquí definidas son contratos ya validados y no deben sobreescribirse sin consenso explícito.

> Roles: **ADMIN** (administrador del conjunto) | **OWNER** (propietario/residente)

---

## Módulo 1 — Autenticación

### Registro (público)

| # | Regla | Rol |
|---|-------|-----|
| A-01 | El formulario de registro solicita: nombre, email, documento (6–12 dígitos numéricos), teléfono (10–13 dígitos numéricos), contraseña (mín. 6 caracteres), tipo de vínculo (OWNER / TENANT / RESIDENT), y razón de solicitud (mín. 20 caracteres). | Público |
| A-02 | El email debe ser único en el sistema; si ya existe se muestra error. | Público |
| A-03 | Todo usuario nuevo inicia con `status = PENDING` y `role = OWNER`. No hay selección de rol en el registro. | Público |
| A-04 | Contraseña y confirmación deben coincidir. | Público |

### Login

| # | Regla | Rol |
|---|-------|-----|
| A-05 | Autenticación por email + contraseña (case-sensitive). | Todos |
| A-06 | Si `status = PENDING` → bloquear login con mensaje "Tu cuenta está pendiente de aprobación". | Todos |
| A-07 | Si `status = SUSPENDED` → bloquear login con mensaje "Tu cuenta ha sido suspendida". | Todos |
| A-08 | Solo usuarios con `status = ACTIVE` pueden iniciar sesión. | Todos |

---

## Módulo 2 — Core (Edificios, Unidades, Usuarios, Titularidades)

> Acceso exclusivo **ADMIN**.

### Edificios

| # | Regla | Rol |
|---|-------|-----|
| C-01 | Admin puede crear edificios con nombre y tipo: `TOWER` o `BLOCK`. | ADMIN |
| C-02 | Admin puede eliminar un edificio **solo si no tiene unidades asignadas**. | ADMIN |
| C-03 | Admin puede listar todos los edificios. | ADMIN |

### Unidades

| # | Regla | Rol |
|---|-------|-----|
| C-04 | Admin puede crear unidades con: edificio (requerido), tipo (`APARTMENT` / `PARKING` / `STORAGE`), identificador (máx. 10 caracteres), área en m² (opcional, debe ser > 0), coeficiente (opcional, 0–1). | ADMIN |
| C-05 | El nombre completo de la unidad se genera automáticamente: `"{NombreEdificio} - {Tipo} {Identificador}"`. | ADMIN |
| C-06 | Admin puede eliminar unidades sin restricciones. | ADMIN |
| C-07 | Admin puede listar unidades por edificio o globalmente. | ADMIN |

### Gestión de Usuarios

| # | Regla | Rol |
|---|-------|-----|
| C-08 | Admin tiene una pestaña "Pendientes" que muestra usuarios con `status = PENDING`. | ADMIN |
| C-09 | Para aprobar un usuario, el admin **debe asignar al menos una unidad**; sin unidades no se puede completar la aprobación. | ADMIN |
| C-10 | Al aprobar, se crean titularidades (`Ownership`) con `status = ACTIVE` para cada unidad asignada y el usuario pasa a `status = ACTIVE`. | ADMIN |
| C-11 | Para cada unidad asignada, el admin selecciona el `relationship_type`: `OWNER`, `TENANT`, o `RESIDENT`. | ADMIN |
| C-12 | Un usuario puede tener múltiples unidades con distintos `relationship_type` por unidad. | ADMIN |

---

## Módulo 3 — Zonas Comunes

### Configuración de Zonas (solo ADMIN)

| # | Regla | Rol |
|---|-------|-----|
| Z-01 | Admin puede crear zonas con: nombre, descripción, capacidad (mín. 1 persona), modo de aprobación (`AUTO` / `MANUAL`), modo de concurrencia (`EXCLUSIVE` / `SHARED` / `SHARED_CAPPED`), depósito requerido (booleano), monto de depósito en COP (requerido si `requires_deposit = true`, debe ser > 0). | ADMIN |
| Z-02 | **Restricción clave**: Si `requires_deposit = true`, el `approval_mode` debe ser `MANUAL`. La opción `AUTO` queda deshabilitada cuando hay depósito. | ADMIN |
| Z-03 | Admin configura horarios de operación por día de la semana: hora apertura, hora cierre, o marcar como `CERRADO`. Por defecto: 08:00–18:00, domingo cerrado. | ADMIN |
| Z-04 | Admin configura límites por propietario/unidad: reservas diarias máx. (def. 1), semanales (def. 7), mensuales (def. 30), horas consecutivas máx. (def. 8). | ADMIN |
| Z-05 | Admin puede cambiar el estado de una zona entre `ACTIVE` y `MAINTENANCE`. | ADMIN |
| Z-06 | Admin puede crear `AreaBlock`s con: razón (requerida), fecha/hora inicio y fin (fin debe ser posterior al inicio). Los bloques impiden reservar en ese rango. | ADMIN |
| Z-07 | Admin puede eliminar `AreaBlock`s en cualquier momento. | ADMIN |
| Z-08 | Admin puede agregar campos personalizados a cada zona: tipos `text`, `number`, `boolean`, `select`; con flag `required`, placeholder, y lista de opciones para `select`. | ADMIN |
| Z-09 | Admin puede modificar cualquier parámetro de configuración después de la creación. | ADMIN |

### Visualización de Zonas (OWNER)

| # | Regla | Rol |
|---|-------|-----|
| Z-10 | Owner ve todas las zonas con `status = ACTIVE`, con capacidad, depósito y horarios. | OWNER |
| Z-11 | Solo las zonas `ACTIVE` muestran botón "Reservar". | OWNER |
| Z-12 | Las zonas en `MAINTENANCE` muestran badge "Mantenimiento" y no se pueden reservar. | OWNER |

---

## Módulo 4 — Reservas

### Crear Reserva (OWNER)

| # | Regla | Validación | Rol |
|---|-------|------------|-----|
| R-01 | Owner debe tener al menos una titularidad (`Ownership`) activa para poder reservar. | Bloqueante | OWNER |
| R-02 | Fechas seleccionables: solo `>= hoy`. Hoy es seleccionable **solo si existe al menos un slot con hora > `ahora + 30 min`** dentro del horario operativo del área. Si el horario ya cerró (todos los slots quedan en el pasado), el día de hoy aparece deshabilitado en el calendario. | Bloqueante | OWNER |
| R-03 | La duración de la reserva (fin − inicio) no puede exceder `max_consecutive_hours` de la zona. | Bloqueante | OWNER |
| R-04 | El tiempo seleccionado debe estar dentro de los horarios de operación del día correspondiente. | Bloqueante | OWNER |
| R-05 | El rango de tiempo (inicio → fin) no puede solaparse con un `AreaBlock` activo. Un bloque solapa si `reserva.start < bloque.end AND reserva.end > bloque.start`. Esta regla se valida en tres capas: (1) visual — los chips de slot cubiertos por el bloque se muestran en ámbar y no son seleccionables; (2) selección de fin — al elegir hora de fin se rechaza cualquier rango que contenga slots bloqueados; (3) submit — `validateReservationConstraints` comprueba el solapamiento antes de persistir. Un día solo se bloquea completamente en el calendario si el bloque cubre la totalidad del horario operativo de ese día. | Bloqueante | OWNER |
| R-06 | Modo `EXCLUSIVE`: no puede haber reservas solapadas (incluyendo `cleanup_time_minutes`). | Bloqueante | OWNER |
| R-07 | Modo `SHARED_CAPPED`: ocupación actual + asistentes no puede superar `capacity`. | Bloqueante | OWNER |
| R-08 | Límite diario: el owner no debe superar `max_reservations_per_unit_daily` en esa fecha. | Bloqueante | OWNER |
| R-09 | Límite semanal: el owner no debe superar `max_reservations_per_unit_weekly` en esa semana ISO. | Bloqueante | OWNER |
| R-10 | Límite mensual: el owner no debe superar `max_reservations_per_unit_monthly` en ese mes calendario. | Bloqueante | OWNER |
| R-11 | Los campos personalizados marcados como `required` deben ser completados. | Bloqueante | OWNER |
| R-12 | El campo "asistentes" solo se muestra en modos `SHARED` y `SHARED_CAPPED`. | — | OWNER |

### Estado inicial de la reserva

| Condición | Estado inicial | `deposit_status` |
|-----------|---------------|-----------------|
| `approval_mode = AUTO` | `APPROVED` | `RETURNED` (no aplica) |
| `approval_mode = MANUAL` + sin depósito | `PENDING_APPROVAL` | — |
| `approval_mode = MANUAL` + con depósito | `PENDING_DEPOSIT` | — |

### Mis Reservas (OWNER)

| # | Regla | Rol |
|---|-------|-----|
| R-13 | Owner ve únicamente sus propias reservas, ordenadas de más reciente a más antigua. | OWNER |
| R-14 | Puede filtrar por estado, nombre de zona o ID. | OWNER |
| R-15 | Si estado = `PENDING_DEPOSIT`: botón para confirmar pago. Al confirmar → `status = PENDING_APPROVAL`, `deposit_status = RECEIVED`, se registra `deposit_receipt_uploaded_at`. | OWNER |
| R-16 | Cancelación permitida solo si: estado en {`APPROVED`, `PENDING_APPROVAL`, `PENDING_DEPOSIT`} **y** `start_datetime > ahora + 24 horas`. Mensaje de error: "Solo puedes cancelar con más de 24 horas de anticipación". | OWNER |

### Cola de Reservas (ADMIN)

| # | Regla | Rol |
|---|-------|-----|
| R-17 | Admin ve todas las reservas de todos los propietarios. | ADMIN |
| R-18 | Aprobar (estado `PENDING_APPROVAL`) → `status = APPROVED`, registra `approved_by`, `approved_at`. Si hay depósito: `deposit_status = RECEIVED`. | ADMIN |
| R-19 | Rechazar (estado `PENDING_APPROVAL`) → `status = REJECTED`, requiere `rejection_reason`, `deposit_status = RETURNED`. | ADMIN |
| R-20 | Los botones Aprobar/Rechazar solo aparecen para reservas en estado `PENDING_APPROVAL`. | ADMIN |

---

## Módulo 5 — PQR (Peticiones, Quejas y Reclamos)

### Crear Ticket (OWNER)

| # | Regla | Rol |
|---|-------|-----|
| P-01 | Owner selecciona categoría (requerida, determina prioridad y SLA). | OWNER |
| P-02 | Asunto: mín. 5 caracteres. Descripción: mín. 20 caracteres. | OWNER |
| P-03 | Estado inicial: `OPEN`. Prioridad heredada de la categoría. | OWNER |
| P-04 | `sla_deadline = created_at + category.sla_hours`. | OWNER |
| P-05 | Al crear se registra automáticamente un evento de sistema con prioridad y horas SLA. | OWNER |

### Lista de Tickets (OWNER)

| # | Regla | Rol |
|---|-------|-----|
| P-06 | Pestañas de filtro: **Abiertos** (`OPEN`, `IN_REVIEW`) / **Pendiente mi respuesta** (`PENDING_OWNER`) / **Cerrados** (`CLOSED`, `FORCE_CLOSED`, `RESOLVED_PENDING_ACCEPTANCE`) / **Todos**. | OWNER |
| P-07 | Ordenados por fecha de creación descendente. | OWNER |
| P-08 | Muestra cuenta regresiva SLA para tickets activos (`OPEN`, `IN_REVIEW`). | OWNER |

### Detalle de Ticket (OWNER)

| # | Regla | Rol |
|---|-------|-----|
| P-09 | Owner puede enviar mensajes tipo `USER_MESSAGE` en cualquier estado activo. | OWNER |
| P-10 | Si estado = `PENDING_OWNER`: botones "Aceptar solución" y "Rechazar solución" (con razón). | OWNER |
| P-11 | Aceptar solución → `status = RESOLVED_PENDING_ACCEPTANCE` + evento de sistema. | OWNER |
| P-12 | Rechazar solución → `rejection_count++`. Si `rejection_count >= 3` → `status = FORCE_CLOSED`; si no → `status = OPEN`. | OWNER |
| P-13 | Si estado = `CLOSED` o `FORCE_CLOSED`: mostrar encuesta CSAT (1–5 estrellas + comentario opcional). Envío actualiza `ticket.csat_rating`. | OWNER |

### Dashboard PQR (ADMIN)

| # | Regla | Rol |
|---|-------|-----|
| P-14 | Admin ve todos los tickets de todos los propietarios. | ADMIN |
| P-15 | Pestañas: **Todos** / **Activos** (`OPEN`, `IN_REVIEW`) / **Pend. propietario** (`PENDING_OWNER`, `RESOLVED_PENDING_ACCEPTANCE`) / **Cerrados** (`CLOSED`, `FORCE_CLOSED`). | ADMIN |
| P-16 | Ordenados por prioridad (`CRITICAL > HIGH > MEDIUM > LOW`), luego por `created_at`. | ADMIN |
| P-17 | Métricas en cabecera: cantidad `OPEN`, `IN_REVIEW`, `PENDING_OWNER`, y **OVERDUE** (activos con `sla_deadline < ahora`). | ADMIN |

### Detalle de Ticket (ADMIN) — Máquina de estados

```
OPEN
 └─[Asignar y revisar]──► IN_REVIEW
                              └─[Proponer solución]──► PENDING_OWNER
                                                           ├─ Owner acepta ──► RESOLVED_PENDING_ACCEPTANCE
                                                           │                        └─[Confirmar cierre]──► CLOSED
                                                           └─ Owner rechaza ──► (rejection_count++)
                                                                                  ├─ count < 3 ──► OPEN
                                                                                  └─ count >= 3 ──► FORCE_CLOSED
```

| # | Regla | Rol |
|---|-------|-----|
| P-18 | Estado `OPEN` → botón "Asignar y revisar": `status = IN_REVIEW`, `assigned_to = admin_id` + evento de sistema. | ADMIN |
| P-19 | Estado `IN_REVIEW` → Admin puede enviar mensajes y usar botón "Proponer solución": publica mensaje en hilo, `status = PENDING_OWNER` + evento. | ADMIN |
| P-20 | Estado `RESOLVED_PENDING_ACCEPTANCE` → botón "Confirmar cierre": `status = CLOSED`, `closed_at = now` + evento. | ADMIN |
| P-21 | **Force Close** disponible en cualquier estado activo (`OPEN`, `IN_REVIEW`, `PENDING_OWNER`): `status = FORCE_CLOSED`, `closed_at = now` + evento "Ticket cerrado a la fuerza por administrador". | ADMIN |
| P-22 | Admin puede enviar mensajes `USER_MESSAGE` en cualquier etapa activa. | ADMIN |
| P-23 | En el detalle se muestra: unidad, estado de asignación, `rejection_count` (si > 0). | ADMIN |

---

## Reglas Transversales

| # | Regla |
|---|-------|
| X-01 | Un usuario sin titularidades activas (`Ownership`) no puede crear reservas ni tickets PQR. |
| X-02 | Cada usuario ve únicamente sus propios datos (reservas, tickets); nunca los de otros owners. |
| X-03 | Todas las comparaciones de fecha/hora se hacen en UTC. |
| X-04 | Los eventos de sistema en PQR se registran automáticamente en cada transición de estado; nunca los genera el usuario directamente. |
| X-05 | No se admiten emails duplicados en la tabla de usuarios. |
| X-06 | No se puede eliminar un edificio que tenga unidades asociadas. |

---

## Tabla Resumen de Acceso por Rol

| Funcionalidad | ADMIN | OWNER |
|---------------|:-----:|:-----:|
| Registrarse | — | ✓ |
| Login | ✓ | ✓ |
| Crear/eliminar edificios | ✓ | — |
| Crear/eliminar unidades | ✓ | — |
| Aprobar usuarios + asignar unidades | ✓ | — |
| Crear/editar zonas comunes | ✓ | — |
| Gestionar AreaBlocks | ✓ | — |
| Ver catálogo de zonas | ✓ | ✓ |
| Crear reserva | — | ✓ |
| Ver todas las reservas | ✓ | Solo propias |
| Aprobar/rechazar reserva | ✓ | — |
| Cancelar reserva propia (>24 h) | — | ✓ |
| Confirmar depósito | — | ✓ |
| Crear ticket PQR | — | ✓ |
| Ver todos los tickets | ✓ | Solo propios |
| Asignar, revisar, proponer solución | ✓ | — |
| Aceptar/rechazar solución | — | ✓ |
| Force Close ticket | ✓ | — |
| Encuesta CSAT | — | ✓ |
