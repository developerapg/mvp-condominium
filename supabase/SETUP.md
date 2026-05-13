# Guía de Setup — Supabase

Instrucciones completas para configurar la base de datos del sistema desde cero.
Leer completo antes de ejecutar cualquier script.

---

## Prerrequisitos

- Cuenta en [supabase.com](https://supabase.com) y proyecto creado
- Acceso al **SQL Editor** del proyecto (Dashboard → SQL Editor)
- Variables de entorno locales: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`

---

## Resumen del orden de ejecución

```
PASO 0  →  000_prerequisites.sql      (SQL Editor, service role)
PASO 1  →  migrations/001_enums.sql
PASO 2  →  migrations/002_tables.sql
PASO 3  →  migrations/003_indexes.sql
PASO 4  →  migrations/004_rls.sql
PASO 5  →  migrations/005_triggers.sql
PASO 6  →  migrations/006_functions.sql
PASO 7  →  Crear admin en Dashboard (Authentication → Users)
PASO 8  →  seed/002_admin_profile.sql
PASO 9  →  seed/003_pqr_categories.sql
PASO 10 →  Habilitar Realtime para pqr_messages
PASO 11 →  Configurar .env.local
```

> El archivo `seed/001_admin_auth.sql` **no se usa** si creas el admin desde el Dashboard
> (recomendado). Ver Paso 7.

---

## Paso 0 — Prerrequisitos (`000_prerequisites.sql`)

**Cuándo:** Antes de cualquier migration.  
**Dónde:** SQL Editor → New query.  
**Permisos:** El SQL Editor de Supabase ya corre con permisos suficientes.

Verifica extensiones necesarias y que el schema `public` esté limpio.

---

## Paso 1–6 — Migrations

**Cuándo:** En orden estricto, una tras otra.  
**Dónde:** SQL Editor → New query → pegar contenido → Run.

| Archivo | Contenido |
|---|---|
| `001_enums.sql` | Tipos ENUM del dominio |
| `002_tables.sql` | 12 tablas con constraints y CHECK |
| `003_indexes.sql` | Índices de performance |
| `004_rls.sql` | Row Level Security + helper functions |
| `005_triggers.sql` | Generación de `reference_number` |
| `006_functions.sql` | RPCs: `get_occupancy`, `reset_database` |

---

## Paso 7 — Crear usuario administrador (recomendado)

**Cuándo:** Después de las migrations, antes del seed.  
**Dónde:** Supabase Dashboard → Authentication → Users → **Add user**.

1. Email: `admin@condominio.com`
2. Password: `admin123` (cambiar en producción)
3. Marcar **Auto Confirm User**
4. Copiar el UUID generado — lo necesitas en el Paso 8

> **Por qué Dashboard y no SQL directo:**  
> Manipular `auth.users` desde SQL requiere conocer el `instance_id` del proyecto y
> puede dejar el registro en estado inconsistente. El Dashboard garantiza que todos
> los campos internos de Auth quedan correctamente inicializados.

---

## Paso 8 — Perfil del administrador

**Cuándo:** Inmediatamente después del Paso 7.  
**Dónde:** SQL Editor.

Editar `seed/002_admin_profile.sql` reemplazando el UUID placeholder con el UUID
copiado en el Paso 7:

```sql
-- Reemplazar 'aaaaaaaa-0000-0000-0000-000000000001' con el UUID real
INSERT INTO public.users (id, auth_id, email, name, role, status)
VALUES ('usr-adm01', '<UUID-del-paso-7>', 'admin@condominio.com', 'Administrador', 'ADMIN', 'ACTIVE');
```

Luego ejecutar el archivo.

---

## Paso 9 — Categorías PQR

**Cuándo:** Después del Paso 8.  
**Dónde:** SQL Editor.

Ejecutar `seed/003_pqr_categories.sql` tal cual. Inserta las 4 categorías del catálogo
del sistema (Emergencia, Queja urgente, Petición, Sugerencia).

---

## Paso 10 — Habilitar Realtime para `pqr_messages`

**Cuándo:** Después de las migrations.  
**Dónde:** Dashboard → Database → Replication → supabase_realtime → Tables.

Activar la tabla `pqr_messages`. Esto habilita las subscripciones WebSocket que usa
el chat del módulo PQR para mostrar mensajes nuevos en tiempo real.

Alternativa por SQL:
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE public.pqr_messages;
```

---

## Paso 11 — Variables de entorno

Editar `.env.local` en la raíz del proyecto:

```
VITE_SUPABASE_URL=https://<tu-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<tu-anon-public-key>
```

Valores en: Dashboard → Project Settings → API.

> Usar siempre la clave `anon` (pública). La clave `service_role` **nunca** va al frontend.

---

## Verificación post-setup

Abrir la consola del navegador en `http://localhost:5173` y ejecutar:

```javascript
// 1. Login del admin
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'admin@condominio.com',
  password: 'admin123'
})
console.log(data?.session ? 'AUTH OK' : error)

// 2. Leer categorías PQR (RLS: acceso público autenticado)
const { data: cats } = await supabase.from('pqr_categories').select('*')
console.log('Categorías:', cats?.length)  // debe ser 4

// 3. Smoke test RLS — como OWNER, no debe ver datos de otros
const { data: res } = await supabase.from('reservations').select('*')
console.log('Mis reservaciones:', res?.length)  // solo las propias
```
