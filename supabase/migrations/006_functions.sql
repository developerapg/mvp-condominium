-- ============================================================
-- 006_functions.sql
-- RPCs (funciones Postgres invocables desde el cliente vía
-- supabase.rpc()):
--
--   get_occupancy      — suma de asistentes en un rango de
--                        fechas para una zona común (crítico
--                        para validación SHARED_CAPPED).
--
--   reset_database     — limpia todas las tablas de datos en
--                        orden FK inverso, preservando el
--                        administrador y las categorías PQR.
--                        Solo ejecutable por ADMIN.
--
-- Ejecutar después de 003_indexes.sql.
-- ============================================================

-- ----------------------------------------------------------
-- get_occupancy
--
-- Retorna la suma de asistentes de reservaciones activas
-- (APPROVED | PENDING_APPROVAL | PENDING_DEPOSIT) que se
-- solapan con el rango [p_start_dt, p_end_dt) para un área.
--
-- STABLE:          no modifica datos; el planner puede cachearlo.
-- SECURITY DEFINER: corre con permisos del definidor (postgres),
--                   no del llamante — permite a un OWNER obtener
--                   la ocupación total del área sin que RLS
--                   bloquee la lectura de reservaciones ajenas.
--
-- Uso TypeScript:
--   const { data } = await supabase.rpc('get_occupancy', {
--     p_area_id, p_start_dt, p_end_dt
--   })
--   // data es INTEGER
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_occupancy(
  p_area_id  TEXT,
  p_start_dt TIMESTAMPTZ,
  p_end_dt   TIMESTAMPTZ
)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(attendees), 0)::INTEGER
  FROM   public.reservations
  WHERE  area_id        = p_area_id
  AND    status         IN ('APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT')
  AND    start_datetime <  p_end_dt
  AND    end_datetime   >  p_start_dt;
$$;

-- ----------------------------------------------------------
-- reset_database
--
-- Elimina todos los datos de usuario en orden FK inverso.
-- Preserva:
--   - El usuario administrador (role = 'ADMIN')
--   - Las categorías PQR (catálogo del sistema)
--
-- Solo puede ser invocado por un usuario con role = 'ADMIN'.
-- Los registros en auth.users de usuarios OWNER deben
-- eliminarse manualmente desde el panel de Supabase o
-- mediante una Edge Function con service_role key.
--
-- Uso TypeScript:
--   const { error } = await supabase.rpc('reset_database')
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reset_database()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Solo ADMIN puede invocar esta función
  IF public.current_user_role() <> 'ADMIN' THEN
    RAISE EXCEPTION 'Acceso denegado: se requiere rol ADMIN';
  END IF;

  -- Eliminar en orden inverso de FK (hijos antes que padres)
  DELETE FROM public.pqr_surveys;
  DELETE FROM public.pqr_attachments;
  DELETE FROM public.pqr_messages;
  DELETE FROM public.pqr_tickets;
  DELETE FROM public.area_blocks;
  DELETE FROM public.reservations;
  DELETE FROM public.ownerships;
  DELETE FROM public.common_areas;
  DELETE FROM public.units;
  DELETE FROM public.buildings;

  -- Eliminar usuarios OWNER (preservar ADMIN)
  DELETE FROM public.users WHERE role = 'OWNER';
END;
$$;
