-- ============================================================
-- 004_rls.sql
-- Row Level Security: habilitar RLS y definir policies por tabla.
--
-- Este archivo es el documento de seguridad del sistema:
-- describe quién puede ver y modificar qué dato, por rol,
-- sin necesidad de leer código de la aplicación.
--
-- ROLES:
--   OWNER  — propietario/inquilino/residente autenticado
--   ADMIN  — administrador del condominio autenticado
--
-- Ejecutar después de 002_tables.sql.
-- ============================================================

-- ----------------------------------------------------------
-- Habilitar RLS en todas las tablas
-- ----------------------------------------------------------
ALTER TABLE public.users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildings        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ownerships       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.common_areas     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.area_blocks      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pqr_categories   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pqr_tickets      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pqr_messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pqr_attachments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pqr_surveys      ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------
-- Helper: rol del usuario autenticado actual.
--
-- SECURITY DEFINER + SET search_path = public:
--   La función bypasea RLS al leer public.users, evitando
--   la recursión circular que ocurre cuando la policy de
--   users llama a current_user_role() que a su vez necesita
--   leer users.
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::TEXT
  FROM   public.users
  WHERE  auth_id = auth.uid()
  LIMIT  1
$$;

-- ----------------------------------------------------------
-- Helper: id de la fila en public.users del usuario actual.
-- Mismo patrón SECURITY DEFINER para evitar recursión.
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM   public.users
  WHERE  auth_id = auth.uid()
  LIMIT  1
$$;

-- ===========================================================
-- USERS
-- OWNER: lee solo su propio perfil; inserta el suyo al registrarse.
-- ADMIN: lee y modifica todos los perfiles.
-- ===========================================================
CREATE POLICY "users_select"
  ON public.users FOR SELECT
  USING (
    auth_id = auth.uid()
    OR public.current_user_role() = 'ADMIN'
  );

CREATE POLICY "users_insert_own"
  ON public.users FOR INSERT
  WITH CHECK (auth_id = auth.uid());

CREATE POLICY "users_update_admin"
  ON public.users FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY "users_delete_admin"
  ON public.users FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- BUILDINGS
-- Todos los autenticados leen; ADMIN escribe.
-- FOR ALL causaría conflicto con la policy SELECT — se separan
-- explícitamente por verbo.
-- ===========================================================
CREATE POLICY "buildings_select"
  ON public.buildings FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "buildings_insert_admin"
  ON public.buildings FOR INSERT
  WITH CHECK (public.current_user_role() = 'ADMIN');

CREATE POLICY "buildings_update_admin"
  ON public.buildings FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY "buildings_delete_admin"
  ON public.buildings FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- UNITS
-- Todos los autenticados leen; ADMIN escribe.
-- ===========================================================
CREATE POLICY "units_select"
  ON public.units FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "units_insert_admin"
  ON public.units FOR INSERT
  WITH CHECK (public.current_user_role() = 'ADMIN');

CREATE POLICY "units_update_admin"
  ON public.units FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY "units_delete_admin"
  ON public.units FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- OWNERSHIPS
-- OWNER: lee solo las suyas. ADMIN: CRUD completo.
-- ===========================================================
CREATE POLICY "ownerships_select"
  ON public.ownerships FOR SELECT
  USING (
    public.current_user_role() = 'ADMIN'
    OR user_id = public.current_app_user_id()
  );

CREATE POLICY "ownerships_insert_admin"
  ON public.ownerships FOR INSERT
  WITH CHECK (public.current_user_role() = 'ADMIN');

CREATE POLICY "ownerships_update_admin"
  ON public.ownerships FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY "ownerships_delete_admin"
  ON public.ownerships FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- COMMON_AREAS
-- OWNER: lee solo las ACTIVE. ADMIN: CRUD completo + MAINTENANCE.
-- ===========================================================
CREATE POLICY "areas_select"
  ON public.common_areas FOR SELECT
  USING (
    status = 'ACTIVE'
    OR public.current_user_role() = 'ADMIN'
  );

CREATE POLICY "areas_insert_admin"
  ON public.common_areas FOR INSERT
  WITH CHECK (public.current_user_role() = 'ADMIN');

CREATE POLICY "areas_update_admin"
  ON public.common_areas FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY "areas_delete_admin"
  ON public.common_areas FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- AREA_BLOCKS
-- OWNER: solo lectura (necesario para validar calendario).
-- ADMIN: CRUD completo.
-- ===========================================================
CREATE POLICY "blocks_select"
  ON public.area_blocks FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "blocks_insert_admin"
  ON public.area_blocks FOR INSERT
  WITH CHECK (public.current_user_role() = 'ADMIN');

CREATE POLICY "blocks_update_admin"
  ON public.area_blocks FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY "blocks_delete_admin"
  ON public.area_blocks FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- RESERVATIONS
-- OWNER: lee, crea y modifica solo las suyas.
-- ADMIN: lee y gestiona todas.
--
-- La validación de ocupación (SHARED_CAPPED) usa la RPC
-- get_occupancy con SECURITY DEFINER, sin necesidad de policy
-- permisiva adicional.
-- ===========================================================
CREATE POLICY "reservations_select"
  ON public.reservations FOR SELECT
  USING (
    public.current_user_role() = 'ADMIN'
    OR user_id = public.current_app_user_id()
  );

CREATE POLICY "reservations_insert_owner"
  ON public.reservations FOR INSERT
  WITH CHECK (
    user_id = public.current_app_user_id()
  );

CREATE POLICY "reservations_update"
  ON public.reservations FOR UPDATE
  USING (
    public.current_user_role() = 'ADMIN'
    OR user_id = public.current_app_user_id()
  );

CREATE POLICY "reservations_delete_admin"
  ON public.reservations FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- PQR_CATEGORIES
-- Catálogo del sistema: lectura para todos los autenticados.
-- Solo ADMIN escribe.
-- ===========================================================
CREATE POLICY "pqr_categories_select"
  ON public.pqr_categories FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "pqr_categories_insert_admin"
  ON public.pqr_categories FOR INSERT
  WITH CHECK (public.current_user_role() = 'ADMIN');

CREATE POLICY "pqr_categories_update_admin"
  ON public.pqr_categories FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY "pqr_categories_delete_admin"
  ON public.pqr_categories FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- PQR_TICKETS
-- OWNER: lee y crea solo los suyos. ADMIN: lee y gestiona todos.
-- ===========================================================
CREATE POLICY "pqr_tickets_select"
  ON public.pqr_tickets FOR SELECT
  USING (
    public.current_user_role() = 'ADMIN'
    OR user_id = public.current_app_user_id()
  );

CREATE POLICY "pqr_tickets_insert_owner"
  ON public.pqr_tickets FOR INSERT
  WITH CHECK (
    user_id = public.current_app_user_id()
  );

CREATE POLICY "pqr_tickets_update"
  ON public.pqr_tickets FOR UPDATE
  USING (
    public.current_user_role() = 'ADMIN'
    OR user_id = public.current_app_user_id()
  );

CREATE POLICY "pqr_tickets_delete_admin"
  ON public.pqr_tickets FOR DELETE
  USING (public.current_user_role() = 'ADMIN');

-- ===========================================================
-- PQR_MESSAGES
-- OWNER: lee y escribe en tickets propios.
-- ADMIN: lee y escribe en todos.
-- Sistema (SECURITY DEFINER en service): inserta sin restricción.
-- ===========================================================
CREATE POLICY "pqr_messages_select"
  ON public.pqr_messages FOR SELECT
  USING (
    public.current_user_role() = 'ADMIN'
    OR ticket_id IN (
      SELECT id FROM public.pqr_tickets
      WHERE user_id = public.current_app_user_id()
    )
  );

CREATE POLICY "pqr_messages_insert"
  ON public.pqr_messages FOR INSERT
  WITH CHECK (
    public.current_user_role() = 'ADMIN'
    OR ticket_id IN (
      SELECT id FROM public.pqr_tickets
      WHERE user_id = public.current_app_user_id()
    )
  );

-- ===========================================================
-- PQR_ATTACHMENTS
-- Mismo aislamiento que pqr_messages.
-- ===========================================================
CREATE POLICY "pqr_attachments_select"
  ON public.pqr_attachments FOR SELECT
  USING (
    public.current_user_role() = 'ADMIN'
    OR ticket_id IN (
      SELECT id FROM public.pqr_tickets
      WHERE user_id = public.current_app_user_id()
    )
  );

CREATE POLICY "pqr_attachments_insert"
  ON public.pqr_attachments FOR INSERT
  WITH CHECK (
    public.current_user_role() = 'ADMIN'
    OR ticket_id IN (
      SELECT id FROM public.pqr_tickets
      WHERE user_id = public.current_app_user_id()
    )
  );

-- ===========================================================
-- PQR_SURVEYS
-- OWNER: lee y crea solo la suya (única por ticket).
-- ADMIN: lee todas.
-- ===========================================================
CREATE POLICY "pqr_surveys_select"
  ON public.pqr_surveys FOR SELECT
  USING (
    public.current_user_role() = 'ADMIN'
    OR user_id = public.current_app_user_id()
  );

CREATE POLICY "pqr_surveys_insert"
  ON public.pqr_surveys FOR INSERT
  WITH CHECK (
    user_id = public.current_app_user_id()
  );
