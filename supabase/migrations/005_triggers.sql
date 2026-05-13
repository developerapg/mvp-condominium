-- ============================================================
-- 005_triggers.sql
-- Generación automática de reference_number para las entidades
-- que el usuario final cita en comunicaciones:
--   - pqr_tickets:  PQR-{YYYY}-{NNN}   (3 dígitos, ~999/año)
--   - reservations: RES-{YYYY}-{NNNN}  (4 dígitos, ~9999/año)
--
-- El conteo es por año calendario para que la secuencia se
-- reinicie automáticamente cada 1 de enero.
-- Ejecutar después de 002_tables.sql.
-- ============================================================

-- ----------------------------------------------------------
-- PQR_TICKETS — referencia PQR-{YYYY}-{NNN}
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_pqr_reference()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_year INT;
  v_seq  INT;
BEGIN
  v_year := EXTRACT(YEAR FROM NOW())::INT;

  SELECT COUNT(*) + 1 INTO v_seq
  FROM   public.pqr_tickets
  WHERE  EXTRACT(YEAR FROM created_at) = v_year;

  NEW.reference_number := 'PQR-' || v_year || '-' || LPAD(v_seq::TEXT, 3, '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pqr_reference
  BEFORE INSERT ON public.pqr_tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_pqr_reference();

-- ----------------------------------------------------------
-- RESERVATIONS — referencia RES-{YYYY}-{NNNN}
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_reservation_reference()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_year INT;
  v_seq  INT;
BEGIN
  v_year := EXTRACT(YEAR FROM NOW())::INT;

  SELECT COUNT(*) + 1 INTO v_seq
  FROM   public.reservations
  WHERE  EXTRACT(YEAR FROM requested_at) = v_year;

  NEW.reference_number := 'RES-' || v_year || '-' || LPAD(v_seq::TEXT, 4, '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reservation_reference
  BEFORE INSERT ON public.reservations
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_reservation_reference();
