-- ============================================================
-- 001_admin_auth.sql
-- Crea el usuario administrador en auth.users de Supabase.
--
-- IMPORTANTE: Este script debe ejecutarse en el SQL Editor de
-- Supabase con permisos de service_role (superusuario).
-- NO puede ejecutarse desde el cliente de la aplicación.
--
-- Ejecutar ANTES de 002_admin_profile.sql.
-- ============================================================

INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  role,
  aud,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change
)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'admin@condominio.com',
  crypt('admin123', gen_salt('bf')),
  NOW(),
  'authenticated',
  'authenticated',
  NOW(),
  NOW(),
  '{"provider": "email", "providers": ["email"]}',
  '{}',
  FALSE,
  '',
  '',
  '',
  ''
);
