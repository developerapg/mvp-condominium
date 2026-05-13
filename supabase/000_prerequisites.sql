-- ============================================================
-- 000_prerequisites.sql
--
-- CUÁNDO EJECUTAR: antes de cualquier migration (001–006).
-- DÓNDE: SQL Editor del proyecto Supabase (ya tiene permisos
--        suficientes; no requiere service_role key separada).
--
-- Qué hace:
--   1. Habilita las extensiones necesarias
--   2. Verifica que no existan tablas previas que puedan
--      causar conflicto (útil en re-instalaciones)
--   3. Limpia enums si existieran de una ejecución anterior
--
-- Si es la primera instalación del proyecto, solo los pasos
-- 1 y 2 son relevantes. El paso 3 solo aplica si estás
-- re-ejecutando las migrations en un proyecto existente.
-- ============================================================

-- ----------------------------------------------------------
-- PASO 1 — Extensiones requeridas
--
-- uuid-ossp  : gen_random_uuid() para PKs
-- pgcrypto   : crypt() para hashing de contraseñas en seed
--              (solo usado en 001_admin_auth.sql si se opta
--              por el método SQL en vez del Dashboard)
-- ----------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------
-- PASO 2 — Verificar que el schema public está disponible
-- (normalmente ya existe en Supabase, pero por seguridad)
-- ----------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS public;
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL   ON ALL TABLES    IN SCHEMA public TO postgres, service_role;
GRANT ALL   ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO postgres, service_role;

-- ----------------------------------------------------------
-- PASO 3 — Limpieza para re-instalación (OPCIONAL)
--
-- DESCOMENTÁR SOLO si estás re-instalando desde cero en un
-- proyecto que ya tuvo migrations previas. Elimina tablas y
-- tipos en orden inverso de dependencias FK.
--
-- ⚠️  DESTRUCTIVO: borra todos los datos existentes.
-- ⚠️  No ejecutar en producción con datos reales.
-- ----------------------------------------------------------

/*
DROP TABLE IF EXISTS public.pqr_surveys      CASCADE;
DROP TABLE IF EXISTS public.pqr_attachments  CASCADE;
DROP TABLE IF EXISTS public.pqr_messages     CASCADE;
DROP TABLE IF EXISTS public.pqr_tickets      CASCADE;
DROP TABLE IF EXISTS public.pqr_categories   CASCADE;
DROP TABLE IF EXISTS public.area_blocks      CASCADE;
DROP TABLE IF EXISTS public.reservations     CASCADE;
DROP TABLE IF EXISTS public.ownerships       CASCADE;
DROP TABLE IF EXISTS public.common_areas     CASCADE;
DROP TABLE IF EXISTS public.units            CASCADE;
DROP TABLE IF EXISTS public.buildings        CASCADE;
DROP TABLE IF EXISTS public.users            CASCADE;

DROP TYPE IF EXISTS pqr_status          CASCADE;
DROP TYPE IF EXISTS pqr_category_type   CASCADE;
DROP TYPE IF EXISTS pqr_priority        CASCADE;
DROP TYPE IF EXISTS sender_role         CASCADE;
DROP TYPE IF EXISTS message_type        CASCADE;
DROP TYPE IF EXISTS deposit_status      CASCADE;
DROP TYPE IF EXISTS reservation_status  CASCADE;
DROP TYPE IF EXISTS area_status         CASCADE;
DROP TYPE IF EXISTS concurrent_mode     CASCADE;
DROP TYPE IF EXISTS approval_mode       CASCADE;
DROP TYPE IF EXISTS unit_type           CASCADE;
DROP TYPE IF EXISTS building_type       CASCADE;
DROP TYPE IF EXISTS relationship_type   CASCADE;
DROP TYPE IF EXISTS user_status         CASCADE;
DROP TYPE IF EXISTS user_role           CASCADE;

DROP FUNCTION IF EXISTS public.current_user_role()     CASCADE;
DROP FUNCTION IF EXISTS public.current_app_user_id()   CASCADE;
DROP FUNCTION IF EXISTS public.get_occupancy(TEXT, TIMESTAMPTZ, TIMESTAMPTZ) CASCADE;
DROP FUNCTION IF EXISTS public.reset_database()        CASCADE;
DROP FUNCTION IF EXISTS public.generate_pqr_reference()        CASCADE;
DROP FUNCTION IF EXISTS public.generate_reservation_reference() CASCADE;
*/

-- ----------------------------------------------------------
-- Confirmación
-- ----------------------------------------------------------
SELECT 'Prerequisites OK — continúa con 001_enums.sql' AS status;
