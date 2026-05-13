-- ============================================================
-- 003_pqr_categories.sql
-- Catálogo inicial de categorías PQR.
--
-- Estos son datos del sistema (no datos de usuario) que
-- determinan la prioridad y el SLA de los tickets creados
-- por los propietarios. El administrador puede ampliar este
-- catálogo desde la interfaz de administración.
--
-- Ejecutar DESPUÉS de las migrations 001-006.
-- ============================================================

INSERT INTO public.pqr_categories (id, type, name, sla_hours, priority) VALUES
  ('cat_001', 'EMERGENCY',        'Emergencia - Fuga de agua o gas',    2,   'CRITICAL'),
  ('cat_002', 'COMPLAINT_URGENT', 'Queja - Ruido nocturno',             24,  'HIGH'),
  ('cat_003', 'REQUEST',          'Petición - Solicitud de documentos', 120, 'MEDIUM'),
  ('cat_004', 'SUGGESTION',       'Sugerencia - Mejora de instalaciones', 240, 'LOW');
