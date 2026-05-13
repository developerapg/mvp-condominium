# Base de Datos — Documentación Técnica

Referencia completa del esquema Supabase (PostgreSQL) del sistema de gestión de condominios.

**Proveedor:** Supabase (PostgreSQL 15)  
**Autenticación:** Supabase Auth (`auth.users`) + perfil de aplicación (`public.users`)  
**Seguridad:** Row Level Security (RLS) habilitado en todas las tablas  
**Última actualización:** 2026-05-13

---

## Índice

1. [Diagrama de entidades](#1-diagrama-de-entidades)
2. [Tablas](#2-tablas)
3. [Enumeraciones (ENUMs)](#3-enumeraciones-enums)
4. [Índices](#4-índices)
5. [Funciones y RPCs](#5-funciones-y-rpcs)
6. [Triggers](#6-triggers)
7. [Row Level Security](#7-row-level-security)
8. [Storage Buckets](#8-storage-buckets)
9. [Decisiones de diseño](#9-decisiones-de-diseño)

---

## 1. Diagrama de entidades

```
auth.users ──────────────────────────────────────────────────────────┐
                                                                      │ auth_id
public.users ─────────┬──────────────────────────────────────────────┘
                       │ user_id
        ┌──────────────┼──────────────────────┐
        │              │                      │
   ownerships     reservations           pqr_tickets
        │              │                      │
    unit_id       area_id               category_id
        │              │                      │
     units       common_areas          pqr_categories
        │
  building_id
        │
   buildings


pqr_tickets ──┬── pqr_messages
              ├── pqr_attachments
              └── pqr_surveys

common_areas ─── area_blocks
```

---

## 2. Tablas

### `public.users`

Perfil de aplicación. Vinculado a `auth.users` mediante `auth_id`.  
Las credenciales (email/password) las gestiona Supabase Auth — esta tabla solo almacena datos de negocio.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK, default `gen_random_uuid()::TEXT` | ID de aplicación |
| `auth_id` | UUID | UNIQUE, FK → `auth.users(id)` ON DELETE CASCADE | Vínculo con Supabase Auth |
| `email` | TEXT | NOT NULL, UNIQUE | Correo electrónico |
| `name` | TEXT | NOT NULL | Nombre completo |
| `role` | `user_role` | NOT NULL, default `'OWNER'` | `ADMIN` o `OWNER` |
| `status` | `user_status` | NOT NULL, default `'PENDING'` | `PENDING`, `ACTIVE`, `SUSPENDED` |
| `phone` | TEXT | | Teléfono de contacto |
| `document_number` | TEXT | | Cédula / documento de identidad |
| `self_declared_type` | `relationship_type` | | Tipo declarado al registrarse |
| `reason` | TEXT | | Motivo de la solicitud de acceso |
| `custom_fields` | JSONB | | Campos adicionales (estructura: `FieldDefinition[]`) |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | Fecha de creación |

---

### `public.buildings`

Torres o bloques físicos del condominio.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK, default `gen_random_uuid()::TEXT` | |
| `name` | TEXT | NOT NULL | Nombre del edificio |
| `type` | `building_type` | NOT NULL | `TOWER` o `BLOCK` |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |

---

### `public.units`

Unidades habitacionales, parqueaderos y trasteros.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK, default `gen_random_uuid()::TEXT` | |
| `building_id` | TEXT | NOT NULL, FK → `buildings(id)` | Edificio al que pertenece |
| `identifier` | TEXT | NOT NULL | Código corto: `"101"`, `"P-03"` |
| `full_name` | TEXT | NOT NULL | Nombre completo: `"Torre A - Apto 101"` |
| `type` | `unit_type` | NOT NULL | `APARTMENT`, `PARKING`, `STORAGE` |
| `area_m2` | NUMERIC | CHECK > 0 | Área en m² |
| `coefficient` | NUMERIC | CHECK BETWEEN 0 AND 1 | Coeficiente de copropiedad |
| `custom_fields` | JSONB | | Campos adicionales |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |

---

### `public.ownerships`

Relación entre un usuario y una unidad. Un usuario puede tener múltiples ownerships (una por unidad) y cada ownership puede ser `OWNER`, `TENANT` o `RESIDENT`.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK, default `gen_random_uuid()::TEXT` | |
| `unit_id` | TEXT | NOT NULL, FK → `units(id)` | |
| `user_id` | TEXT | NOT NULL, FK → `users(id)` | |
| `relationship_type` | `relationship_type` | NOT NULL | `OWNER`, `TENANT`, `RESIDENT` |
| `start_date` | DATE | NOT NULL | Fecha de inicio |
| `end_date` | DATE | | Fecha de fin (null = activa) |
| `status` | TEXT | NOT NULL, CHECK IN (`ACTIVE`,`INACTIVE`), default `'ACTIVE'` | |

---

### `public.common_areas`

Zonas comunes reservables (salón, gimnasio, BBQ, etc.).

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | |
| `name` | TEXT | NOT NULL | |
| `description` | TEXT | NOT NULL, default `''` | |
| `capacity` | INTEGER | NOT NULL, CHECK >= 1 | Aforo máximo |
| `rental_cost` | NUMERIC | NOT NULL, CHECK >= 0 | Costo por reserva |
| `deposit_required` | NUMERIC | NOT NULL, CHECK >= 0 | Monto del depósito |
| `requires_deposit` | BOOLEAN | NOT NULL, default FALSE | Si requiere depósito previo |
| `cleanup_time_minutes` | INTEGER | NOT NULL, default 0 | Tiempo de limpieza post-reserva |
| `max_reservations_per_unit_monthly` | INTEGER | NOT NULL, default 30 | Límite mensual por unidad |
| `max_reservations_per_unit_daily` | INTEGER | NOT NULL, default 1 | Límite diario por unidad |
| `max_reservations_per_unit_weekly` | INTEGER | NOT NULL, default 7 | Límite semanal por unidad |
| `max_consecutive_hours` | NUMERIC | NOT NULL, default 8 | Máx. horas por reserva |
| `approval_mode` | `approval_mode` | NOT NULL, default `'MANUAL'` | `AUTO` o `MANUAL` |
| `concurrent_mode` | `concurrent_mode` | NOT NULL, default `'EXCLUSIVE'` | Ver nota |
| `custom_fields` | JSONB | NOT NULL, default `'[]'` | Campos personalizados del formulario |
| `operating_hours` | JSONB | NOT NULL | Horarios por día (ver estructura) |
| `status` | `area_status` | NOT NULL, default `'ACTIVE'` | `ACTIVE` o `MAINTENANCE` |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |

**Constraint de negocio:**
```sql
CONSTRAINT deposit_requires_manual
  CHECK (requires_deposit = FALSE OR approval_mode = 'MANUAL')
```
Si se requiere depósito, el modo de aprobación debe ser `MANUAL`.

**Estructura de `operating_hours` (JSONB):**
```json
{
  "monday":    { "open": "08:00", "close": "18:00" },
  "tuesday":   { "open": "08:00", "close": "18:00" },
  "wednesday": "CLOSED",
  "thursday":  { "open": "08:00", "close": "18:00" },
  "friday":    { "open": "08:00", "close": "18:00" },
  "saturday":  { "open": "09:00", "close": "17:00" },
  "sunday":    "CLOSED"
}
```

**Modos de concurrencia (`concurrent_mode`):**
- `EXCLUSIVE` — solo una reserva activa a la vez (incluye tiempo de limpieza)
- `SHARED` — múltiples reservas simultáneas sin límite de aforo
- `SHARED_CAPPED` — múltiples reservas hasta el límite de `capacity` (usa RPC `get_occupancy`)

---

### `public.reservations`

Reservaciones de zonas comunes. El `reference_number` es generado automáticamente por trigger.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | UUID generado por Postgres |
| `reference_number` | TEXT | UNIQUE | Generado: `RES-{YYYY}-{NNNN}` |
| `area_id` | TEXT | NOT NULL, FK → `common_areas(id)` | |
| `unit_id` | TEXT | NOT NULL, FK → `units(id)` | |
| `user_id` | TEXT | NOT NULL, FK → `users(id)` | |
| `requested_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |
| `start_datetime` | TIMESTAMPTZ | NOT NULL | |
| `end_datetime` | TIMESTAMPTZ | NOT NULL | |
| `status` | `reservation_status` | NOT NULL | Ver estados |
| `attendees` | INTEGER | NOT NULL, CHECK >= 1, default 1 | |
| `custom_field_values` | JSONB | | Respuestas a campos personalizados |
| `deposit_receipt_url` | TEXT | | URL del comprobante en Storage |
| `deposit_receipt_uploaded_at` | TIMESTAMPTZ | | |
| `deposit_status` | `deposit_status` | | `PENDING`, `RECEIVED`, `RETURNED`, `RETAINED` |
| `approved_by` | TEXT | FK → `users(id)` | Admin que aprobó |
| `approved_at` | TIMESTAMPTZ | | |
| `rejected_reason` | TEXT | | Motivo de rechazo |
| `cancelled_at` | TIMESTAMPTZ | | |
| `notes` | TEXT | | |

**Constraint:**
```sql
CONSTRAINT end_after_start CHECK (end_datetime > start_datetime)
```

**Ciclo de vida de estados:**
```
PENDING_DEPOSIT → PENDING_APPROVAL → APPROVED
                                   ↘ REJECTED
                → CANCELLED (si > 24h antes del inicio)
                → COMPLETED (futuro)
```

---

### `public.area_blocks`

Bloqueos de mantenimiento sobre zonas comunes.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | |
| `area_id` | TEXT | NOT NULL, FK → `common_areas(id)` | |
| `reason` | TEXT | NOT NULL | Motivo del bloqueo |
| `start_datetime` | TIMESTAMPTZ | NOT NULL | |
| `end_datetime` | TIMESTAMPTZ | NOT NULL | |
| `created_by` | TEXT | NOT NULL, FK → `users(id)` | Admin que creó el bloqueo |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |

---

### `public.pqr_categories`

Catálogo del sistema. Determina la prioridad y el SLA de los tickets. Datos de configuración, no de usuario.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | |
| `type` | `pqr_category_type` | NOT NULL | `EMERGENCY`, `COMPLAINT_URGENT`, `COMPLAINT`, `REQUEST`, `SUGGESTION` |
| `name` | TEXT | NOT NULL | Nombre legible |
| `sla_hours` | INTEGER | NOT NULL, CHECK > 0 | Horas para primera respuesta |
| `priority` | `pqr_priority` | NOT NULL | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` |

**Seed inicial:**

| ID | Tipo | Nombre | SLA | Prioridad |
|---|---|---|---|---|
| `cat_001` | `EMERGENCY` | Emergencia - Fuga de agua o gas | 2h | CRITICAL |
| `cat_002` | `COMPLAINT_URGENT` | Queja - Ruido nocturno | 24h | HIGH |
| `cat_003` | `REQUEST` | Petición - Solicitud de documentos | 120h | MEDIUM |
| `cat_004` | `SUGGESTION` | Sugerencia - Mejora de instalaciones | 240h | LOW |

---

### `public.pqr_tickets`

Tickets de soporte (PQR: Peticiones, Quejas, Reclamos). El `reference_number` es generado por trigger.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | UUID |
| `reference_number` | TEXT | UNIQUE | Generado: `PQR-{YYYY}-{NNN}` |
| `user_id` | TEXT | NOT NULL, FK → `users(id)` | Propietario que radicó |
| `unit_id` | TEXT | NOT NULL, FK → `units(id)` | Unidad relacionada |
| `category_id` | TEXT | NOT NULL, FK → `pqr_categories(id)` | |
| `subject` | TEXT | NOT NULL | Asunto |
| `description` | TEXT | NOT NULL | Descripción completa |
| `status` | `pqr_status` | NOT NULL, default `'OPEN'` | Ver máquina de estados |
| `priority` | `pqr_priority` | NOT NULL | Heredada de la categoría al crear |
| `custom_field_values` | JSONB | | |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |
| `sla_deadline` | TIMESTAMPTZ | NOT NULL | `created_at + category.sla_hours` |
| `assigned_to` | TEXT | FK → `users(id)` | Admin asignado |
| `rejection_count` | INTEGER | NOT NULL, CHECK >= 0, default 0 | Rechazos del propietario (max 2) |
| `csat_rating` | INTEGER | CHECK BETWEEN 1 AND 5 | Rating de satisfacción |
| `closed_at` | TIMESTAMPTZ | | |

**Máquina de estados:**
```
OPEN → IN_REVIEW (admin asigna)
     → PENDING_OWNER (admin propone solución)
     → RESOLVED_PENDING_ACCEPTANCE (propietario acepta)
     → CLOSED (admin confirma cierre)
     
PENDING_OWNER → OPEN (propietario rechaza, rejection_count < 3)
             → FORCE_CLOSED (rejection_count >= 3)
             
Cualquier estado → FORCE_CLOSED (admin cierre forzado)
```

---

### `public.pqr_messages`

Mensajes del chat y eventos de sistema de un ticket.

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | |
| `ticket_id` | TEXT | NOT NULL, FK → `pqr_tickets(id)` | |
| `sender_id` | TEXT | | ID del usuario o `NULL` para SYSTEM |
| `sender_role` | `sender_role` | NOT NULL | `ADMIN`, `OWNER`, `SYSTEM` |
| `message_type` | `message_type` | NOT NULL | `USER_MESSAGE`, `SYSTEM_EVENT` |
| `content` | TEXT | NOT NULL | |
| `attachments` | JSONB | | Paths en Storage |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |
| `read_at` | TIMESTAMPTZ | | |

> `sender_id` es TEXT nullable (no FK) para soportar el valor literal `NULL` en mensajes automáticos del sistema. Los eventos de sistema son insertados por RPCs con `SECURITY DEFINER`.

---

### `public.pqr_attachments`

Metadatos de archivos adjuntos a mensajes PQR. El contenido binario vive en Supabase Storage (bucket `pqr-attachments`).

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | |
| `ticket_id` | TEXT | NOT NULL, FK → `pqr_tickets(id)` | |
| `message_id` | TEXT | FK → `pqr_messages(id)` | |
| `filename` | TEXT | NOT NULL | Nombre original del archivo |
| `mime_type` | TEXT | NOT NULL | |
| `storage_path` | TEXT | NOT NULL | Path en bucket `pqr-attachments` |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |

---

### `public.pqr_surveys`

Encuesta CSAT (Customer Satisfaction) al cerrar un ticket. Una por ticket (`UNIQUE` en `ticket_id`).

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | TEXT | PK | |
| `ticket_id` | TEXT | NOT NULL, UNIQUE, FK → `pqr_tickets(id)` | |
| `user_id` | TEXT | NOT NULL, FK → `users(id)` | |
| `rating` | INTEGER | NOT NULL, CHECK BETWEEN 1 AND 5 | Estrellas |
| `comment` | TEXT | | Comentario opcional |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `NOW()` | |

---

## 3. Enumeraciones (ENUMs)

| Nombre | Valores |
|---|---|
| `user_role` | `ADMIN`, `OWNER` |
| `user_status` | `PENDING`, `ACTIVE`, `SUSPENDED` |
| `relationship_type` | `OWNER`, `TENANT`, `RESIDENT` |
| `building_type` | `TOWER`, `BLOCK` |
| `unit_type` | `APARTMENT`, `PARKING`, `STORAGE` |
| `approval_mode` | `AUTO`, `MANUAL` |
| `concurrent_mode` | `EXCLUSIVE`, `SHARED`, `SHARED_CAPPED` |
| `area_status` | `ACTIVE`, `MAINTENANCE` |
| `reservation_status` | `PENDING_DEPOSIT`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `CANCELLED`, `COMPLETED` |
| `deposit_status` | `PENDING`, `RECEIVED`, `RETURNED`, `RETAINED` |
| `pqr_priority` | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` |
| `pqr_category_type` | `EMERGENCY`, `COMPLAINT_URGENT`, `COMPLAINT`, `REQUEST`, `SUGGESTION` |
| `pqr_status` | `OPEN`, `IN_REVIEW`, `PENDING_OWNER`, `RESOLVED_PENDING_ACCEPTANCE`, `CLOSED`, `FORCE_CLOSED` |
| `message_type` | `USER_MESSAGE`, `SYSTEM_EVENT` |
| `sender_role` | `ADMIN`, `OWNER`, `SYSTEM` |

---

## 4. Índices

| Índice | Tabla | Columnas | Propósito |
|---|---|---|---|
| `idx_users_auth_id` | `users` | `auth_id` | Lookup del perfil por sesión Auth |
| `idx_users_status` | `users` | `status` | Filtrar usuarios PENDING |
| `idx_users_role` | `users` | `role` | Diferenciar ADMIN/OWNER |
| `idx_units_building` | `units` | `building_id` | Listar unidades por edificio |
| `idx_ownerships_user` | `ownerships` | `user_id` | Unidades de un usuario |
| `idx_ownerships_unit` | `ownerships` | `unit_id` | Usuarios de una unidad |
| `idx_ownerships_status` | `ownerships` | `status` | Filtrar activas |
| `idx_areas_status` | `common_areas` | `status` | Filtrar ACTIVE/MAINTENANCE |
| **`idx_reservations_overlap`** | `reservations` | `(area_id, start_datetime, end_datetime)` | **Crítico**: usado por `get_occupancy` RPC para overlap queries |
| `idx_reservations_user` | `reservations` | `user_id` | Reservas de un usuario |
| `idx_reservations_unit` | `reservations` | `unit_id` | Reservas de una unidad |
| `idx_reservations_status` | `reservations` | `status` | Filtrar por estado |
| `idx_blocks_area` | `area_blocks` | `area_id` | Bloqueos de un área |
| `idx_pqr_tickets_user` | `pqr_tickets` | `user_id` | Tickets de un propietario |
| `idx_pqr_tickets_status` | `pqr_tickets` | `status` | Dashboard por estado |
| `idx_pqr_tickets_assigned` | `pqr_tickets` | `assigned_to` | Tickets asignados a un admin |
| `idx_pqr_tickets_sla` | `pqr_tickets` | `sla_deadline` WHERE status NOT IN (`CLOSED`,`FORCE_CLOSED`) | Índice parcial para alertas SLA vencido |
| `idx_pqr_messages_ticket` | `pqr_messages` | `ticket_id` | Mensajes de un ticket |
| `idx_pqr_messages_created` | `pqr_messages` | `(ticket_id, created_at)` | Mensajes ordenados cronológicamente |
| `idx_pqr_attachments_ticket` | `pqr_attachments` | `ticket_id` | |
| `idx_pqr_attachments_message` | `pqr_attachments` | `message_id` | |

---

## 5. Funciones y RPCs

### `public.current_user_role() → TEXT`

Retorna el rol (`ADMIN`/`OWNER`) del usuario autenticado actual consultando `public.users` por `auth_id = auth.uid()`.

- `SECURITY DEFINER` + `SET search_path = public`: bypasea RLS para evitar recursión circular (la policy de `users` llama a esta función; sin el bypass se produciría un loop)
- `STABLE`: el planner puede cachear el resultado dentro de la misma transacción
- Usada internamente por las policies RLS

### `public.current_app_user_id() → TEXT`

Retorna el `id` (TEXT) en `public.users` del usuario autenticado. Mismo patrón que `current_user_role()`.

### `public.get_occupancy(p_area_id TEXT, p_start_dt TIMESTAMPTZ, p_end_dt TIMESTAMPTZ) → INTEGER`

**RPC callable desde el cliente** vía `supabase.rpc('get_occupancy', {...})`.

Retorna la suma de `attendees` de reservaciones activas (`APPROVED | PENDING_APPROVAL | PENDING_DEPOSIT`) que se solapan con el rango `[p_start_dt, p_end_dt)` para el área `p_area_id`.

- Usado por `validateReservationConstraints()` en el servicio de reservaciones para el modo `SHARED_CAPPED`
- `SECURITY DEFINER`: permite al OWNER leer asistentes de reservaciones ajenas sin que RLS lo bloquee (información de ocupación necesaria para validar cupo)
- El índice compuesto `idx_reservations_overlap` cubre esta query directamente

**Condición de overlap correcta:**
```sql
start_datetime < p_end_dt AND end_datetime > p_start_dt
```
Dos reservas se solapan si una empieza antes de que la otra termine Y termina después de que la otra empiece. Esta condición excluye correctamente reservas consecutivas (ej. una termina a las 14:00 y otra empieza a las 14:00 — no se solapan).

### `public.reset_database() → VOID`

**RPC de administración** que elimina todos los datos de usuario en orden FK inverso. Preserva el administrador y las categorías PQR.

- Solo ejecutable por usuarios con `role = 'ADMIN'` (verificado dentro de la función)
- Los registros en `auth.users` de usuarios OWNER **no se eliminan** desde esta función (requiere service_role key o el panel de Supabase)
- `SECURITY DEFINER` + `SET search_path = public`

---

## 6. Triggers

### `trg_pqr_reference` → `generate_pqr_reference()`

Se dispara `BEFORE INSERT` en `pqr_tickets`. Genera el `reference_number` con formato `PQR-{YYYY}-{NNN}` (3 dígitos, con padding de ceros).

La secuencia se reinicia automáticamente cada año calendario contando el número de tickets del año actual + 1.

### `trg_reservation_reference` → `generate_reservation_reference()`

Se dispara `BEFORE INSERT` en `reservations`. Genera el `reference_number` con formato `RES-{YYYY}-{NNNN}` (4 dígitos).

**¿Por qué `reference_number` separado del PK?**  
El PK es un UUID (opaco, no legible). El `reference_number` es el identificador que el usuario cita en conversaciones con la administración ("mi reserva RES-2026-0042"). Tenerlos separados permite que el PK sea estable y técnico mientras el número de referencia es legible y significativo para el negocio.

---

## 7. Row Level Security

RLS está habilitado en las 12 tablas. La seguridad es enforcement del servidor — no depende del código del cliente.

### Matriz de permisos

| Tabla | OWNER | ADMIN |
|---|---|---|
| `users` | Lee su propio perfil; inserta el suyo al registrarse | Lee y modifica todos |
| `buildings` | Solo lectura | CRUD completo |
| `units` | Solo lectura | CRUD completo |
| `ownerships` | Lee solo las suyas | CRUD completo |
| `common_areas` | Lee las ACTIVE | CRUD completo (incluyendo MAINTENANCE) |
| `area_blocks` | Solo lectura | CRUD completo |
| `reservations` | Lee, crea y modifica las suyas | Lee y gestiona todas |
| `pqr_categories` | Solo lectura | CRUD completo |
| `pqr_tickets` | Lee y crea los suyos | Lee y gestiona todos |
| `pqr_messages` | Lee y escribe en tickets propios | Lee y escribe en todos |
| `pqr_attachments` | Lee en tickets propios | Lee todos |
| `pqr_surveys` | Lee y crea la suya por ticket | Lee todas |

### Notas importantes

**Recursión en `users`:** La policy de SELECT en `users` llama a `current_user_role()`, que a su vez lee `users`. Se evita con `SECURITY DEFINER + SET search_path = public` en la función helper, que bypasea RLS al ejecutarse.

**Ocupación cross-user:** Un OWNER necesita saber cuánto aforo hay en un área para validar si puede reservar (modo `SHARED_CAPPED`). La RPC `get_occupancy` corre como `SECURITY DEFINER`, no como el usuario llamante, permitiendo sumar asistentes de reservaciones ajenas sin exponer sus datos.

**Eventos de sistema en PQR:** Los mensajes con `sender_role = 'SYSTEM'` son insertados por RPCs con `SECURITY DEFINER`. La policy de INSERT en `pqr_messages` requiere que el `ticket_id` pertenezca al usuario o que sea ADMIN — las RPCs del servidor sortean esta restricción.

---

## 8. Storage Buckets

| Bucket | Propósito | Path pattern |
|---|---|---|
| `pqr-attachments` | Adjuntos de mensajes PQR | `{ticketId}/{timestamp}_{filename}` |
| `reservation-receipts` | Comprobantes de depósito de reservas | `{reservationId}/{timestamp}_{filename}` |

Los paths se almacenan en `pqr_attachments.storage_path` y `reservations.deposit_receipt_url` respectivamente.

---

## 9. Decisiones de diseño

### IDs como TEXT (no UUID nativo)

Las PKs son `TEXT` con `DEFAULT gen_random_uuid()::TEXT`. Esto permite que el seed use IDs legibles heredados del mock (`'usr-adm01'`, `'cat_001'`) mientras que los registros nuevos reciben UUIDs generados por Postgres. La capa TypeScript los trata uniformemente como `string`.

### `sender_id` nullable en `pqr_messages`

En el modelo mock, los mensajes de sistema usaban el literal `'SYSTEM'` como `sender_id`. Con FK a `public.users` esto sería inválido. La solución es hacer la columna `TEXT` sin FK, con `NULL` para mensajes automáticos y un UUID real para mensajes de usuario. El `sender_role = 'SYSTEM'` es suficiente para distinguirlos en la UI.

### JSONB para campos complejos

`operating_hours`, `custom_fields` y `custom_field_values` usan JSONB porque:
- Sus estructuras son definidas por el admin del condominio (variables por instalación)
- Los tipos TypeScript del cliente los definen completamente — no se necesita validación en Postgres
- JSONB es indexable y queryable si en el futuro se necesita filtrar por estos campos

### Triggers vs. secuencias para `reference_number`

Se usaron triggers en vez de `SEQUENCE` porque la numeración reinicia cada año calendario. Una `SEQUENCE` de Postgres no reinicia automáticamente por año. El trigger cuenta los registros del año actual + 1, lo que es suficientemente eficiente para el volumen esperado de un MVP.

### `get_occupancy` como RPC

La validación de ocupación para `SHARED_CAPPED` requiere leer reservaciones de otros usuarios (cross-user). Implementarla como RPC con `SECURITY DEFINER` resuelve el problema de RLS sin agregar una policy permisiva en la tabla que abriría datos innecesarios. El índice compuesto `(area_id, start_datetime, end_datetime)` hace la query eficiente.
