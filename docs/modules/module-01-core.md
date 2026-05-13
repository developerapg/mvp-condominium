# Módulo 1: Gestión Core — Especificación

## Propósito

Columna vertebral del sistema. Mapea la estructura física del condominio (Torres → Unidades) y gestiona el ciclo de vida de los usuarios, incluyendo el flujo de registro y aprobación de propietarios.

---

## Actores

| Actor | Acciones permitidas |
|-------|---------------------|
| **Administrador** | CRUD de torres/bloques, CRUD de unidades, ver y aprobar registros pendientes, asignar unidades a propietarios |
| **Propietario** | Auto-registro, ver su perfil y sus unidades vinculadas |
| **Visitante** | Acceder a la página de registro |

---

## Entidades del dominio

### User

```typescript
type RelationshipType = 'OWNER' | 'TENANT' | 'RESIDENT'

interface User {
  id: string
  email: string
  name: string
  role: 'ADMIN' | 'OWNER'
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED'
  password_plain: string           // solo en mock; en Fase 2 → hash bcrypt
  phone?: string
  document_number?: string         // cédula de ciudadanía
  self_declared_type?: RelationshipType  // auto-declarado en el registro
  reason?: string                  // motivo de la solicitud (requerido en registro)
  created_at: string
}
```

### Building

```typescript
interface Building {
  id: string
  name: string
  type: 'TOWER' | 'BLOCK'
  created_at: string
}
```

### Unit

```typescript
interface Unit {
  id: string
  building_id: string
  identifier: string           // "101", "P-01", "D-02"
  full_name: string            // auto: "{building} - {tipo} {id}"
  type: 'APARTMENT' | 'PARKING' | 'STORAGE'
  area_m2?: number
  coefficient?: number
  created_at: string
}
```

### Ownership

Representa la relación entre una persona y una unidad. Una unidad puede tener múltiples registros de Ownership (propietario legal + arrendatario, por ejemplo).

```typescript
interface Ownership {
  id: string
  unit_id: string
  user_id: string
  relationship_type: 'OWNER' | 'TENANT' | 'RESIDENT'
  start_date: string
  end_date: string | null
  status: 'ACTIVE' | 'INACTIVE'
}
```

| Tipo | Significado | Puede reservar zonas | Vota en asamblea |
|------|-------------|----------------------|------------------|
| `OWNER` | Propietario legal (escrituras) | Sí | Sí |
| `TENANT` | Arrendatario con contrato | Sí | No |
| `RESIDENT` | Residente sin contrato formal (familiar, etc.) | Sí (configurable) | No |

---

## Flujo de registro de usuario

```
[Visitante]                            [Administrador]
     │                                       │
     ├─ GET /register                        │
     │  Form: nombre, cédula, teléfono,      │
     │        email, contraseña,             │
     │        tipo de relación (OWNER /      │
     │        TENANT / RESIDENT),            │
     │        motivo de la solicitud *       │
     │                                       │
     ├─ POST register()                      │
     │  → User creado con status=PENDING     │
     │  → NO puede iniciar sesión            │
     │  → Pantalla de confirmación           │
     │                                       │
     │              GET /app/core/users (tab Pendientes)
     │                               │
     │              Ve motivo + tipo auto-declarado
     │              Busca y selecciona unidades (con filtro)
     │              Confirma relationship_type por unidad
     │              Presiona "Confirmar aprobación"
     │                               │
     │              activateUser(userId, assignments[])
     │              → status: PENDING → ACTIVE
     │              → Ownerships creadas con relationship_type
     │
     ├─ POST /login (ya puede autenticarse)
     └─ Dashboard muestra sus unidades
```

### Reglas de negocio del registro

1. El email debe ser único en el sistema.
2. La contraseña mínima es de 6 caracteres.
3. El campo **motivo** es obligatorio — el admin necesita contexto para verificar.
4. El usuario declara su tipo de relación (`self_declared_type`), pero el admin puede confirmar o ajustar al aprobar.
5. Un usuario PENDING no puede iniciar sesión (error con mensaje explicativo).
6. Un usuario SUSPENDED tampoco puede iniciar sesión.
7. La asignación de unidades en el momento de aprobación es **opcional** — el admin puede aprobar sin asignar unidades y hacerlo después.
8. Una unidad puede tener múltiples Ownerships activos simultáneos (propietario + arrendatario).

---

## Flujo de gestión de torres y unidades

### Torres/Bloques

- El admin crea torres (`TOWER`) o bloques (`BLOCK`) con nombre libre.
- No se puede eliminar un edificio que tenga unidades vinculadas.

### Unidades

- Tipo: `APARTMENT` (apartamento), `PARKING` (parqueadero), `STORAGE` (depósito).
- El `full_name` se genera automáticamente: `{nombre edificio} - {tipo} {identificador}`.
  - Ej: `Torre A - Apto 101`, `Torre A - Parqueadero P-01`.
- `area_m2` y `coefficient` son opcionales (aplican principalmente a apartamentos).

---

## Rutas

| Ruta | Acceso | Descripción |
|------|--------|-------------|
| `/register` | Público | Formulario de solicitud de acceso (auto-registro) |
| `/app/core/buildings` | Admin | CRUD de torres y bloques |
| `/app/core/units` | Admin | CRUD de unidades con filtro por edificio |
| `/app/core/units/:unitId` | Admin | Hoja de vida de la unidad: datos, personas vinculadas, historial (futuro) |
| `/app/core/users` | Admin | Tabs: Activos (con unidades y roles) / Pendientes (con motivo y aprobación) |
| `/app/profile` | Propietario | Ver perfil y unidades propias |

---

## Servicios mock implementados

| Función | Archivo | Descripción |
|---------|---------|-------------|
| `login()` | `auth.service.ts` | Valida credenciales y status del usuario |
| `register()` | `auth.service.ts` | Crea usuario con status PENDING |
| `getUsers()` | `core.service.ts` | Todos los usuarios (sin password) |
| `getPendingUsers()` | `core.service.ts` | Solo usuarios con status PENDING |
| `activateUser()` | `core.service.ts` | Cambia status a ACTIVE y crea ownerships con relationship_type |
| `getBuildings()` | `core.service.ts` | Lista de edificios |
| `createBuilding()` | `core.service.ts` | Crear edificio |
| `deleteBuilding()` | `core.service.ts` | Eliminar (protegido si tiene unidades) |
| `getUnits()` | `core.service.ts` | Lista de unidades |
| `createUnit()` | `core.service.ts` | Crear unidad con full_name auto |
| `deleteUnit()` | `core.service.ts` | Eliminar unidad |
| `getOwnerships()` | `core.service.ts` | Relaciones usuario-unidad |

---

## Hoja de vida de la unidad (`/app/core/units/:unitId`)

Vista mínima implementada con:
- Ficha técnica: edificio, tipo, identificador, área m², coeficiente
- Personas vinculadas: nombre, email, cédula, tipo de relación, fecha desde
- Placeholders para historial de reservas (Módulo 2) y PQRs (Módulo 3)

## Data mock de referencia

| Usuario | Estado | Tipo declarado | Unidades |
|---------|--------|----------------|----------|
| María González (admin) | ACTIVE | — | — |
| Juan Pérez | ACTIVE | OWNER | Torre A - Apto 101, Parqueadero P-01 |
| Ana García | ACTIVE | OWNER | Bloque B - Apto 201 |
| Pedro Sánchez | ACTIVE | OWNER | Torre A - Apto 102 |
| Carlos Ruiz | PENDING | TENANT | — (pendiente aprobación) |

## Pendiente (Fase 2 / backend real)

- Hash de contraseñas con bcrypt.
- Email de notificación al propietario cuando su cuenta es aprobada.
- Suspensión de cuenta con justificación y registro de auditoría.
- Historial de cambios de ownership (transferencia de propiedad, fin de arrendamiento).
- Reglas de reserva diferenciadas por relationship_type (configurable por conjunto).
- Invitación por email (admin genera link temporal para que el usuario complete registro).
