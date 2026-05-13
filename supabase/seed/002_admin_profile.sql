-- ============================================================
-- 002_admin_profile.sql
-- Crea el perfil del administrador en public.users.
--
-- Ejecutar DESPUÉS de 001_admin_auth.sql y DESPUÉS de que
-- las migrations 001-006 hayan sido aplicadas.
-- ============================================================

INSERT INTO public.users (
  id,
  auth_id,
  email,
  name,
  role,
  status,
  created_at
)
VALUES (
  'usr-adm01',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'admin@condominio.com',
  'Administrador',
  'ADMIN',
  'ACTIVE',
  NOW()
);
