-- ============================================================
-- 002_tables.sql
-- Definición de tablas con constraints y CHECK.
-- Orden respeta dependencias FK (padres antes que hijos).
-- Ejecutar después de 001_enums.sql.
-- ============================================================

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------
-- USERS
-- Vinculado a Supabase Auth vía auth_id.
-- password_plain NO existe — las credenciales las gestiona auth.users.
-- ----------------------------------------------------------
CREATE TABLE public.users (
  id              TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  auth_id         UUID        UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email           TEXT        NOT NULL UNIQUE,
  name            TEXT        NOT NULL,
  role            user_role   NOT NULL DEFAULT 'OWNER',
  status          user_status NOT NULL DEFAULT 'PENDING',
  phone           TEXT,
  document_number TEXT,
  self_declared_type relationship_type,
  reason          TEXT,
  custom_fields   JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------
-- BUILDINGS
-- ----------------------------------------------------------
CREATE TABLE public.buildings (
  id         TEXT          PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  name       TEXT          NOT NULL,
  type       building_type NOT NULL,
  created_at TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------
-- UNITS
-- ----------------------------------------------------------
CREATE TABLE public.units (
  id           TEXT      PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  building_id  TEXT      NOT NULL REFERENCES public.buildings(id),
  identifier   TEXT      NOT NULL,
  full_name    TEXT      NOT NULL,
  type         unit_type NOT NULL,
  area_m2      NUMERIC   CHECK (area_m2 > 0),
  coefficient  NUMERIC   CHECK (coefficient BETWEEN 0 AND 1),
  custom_fields JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------
-- OWNERSHIPS
-- Relación entre usuario y unidad con tipo de vínculo.
-- ----------------------------------------------------------
CREATE TABLE public.ownerships (
  id                TEXT              PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  unit_id           TEXT              NOT NULL REFERENCES public.units(id),
  user_id           TEXT              NOT NULL REFERENCES public.users(id),
  relationship_type relationship_type NOT NULL,
  start_date        DATE              NOT NULL,
  end_date          DATE,
  status            TEXT              NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

-- ----------------------------------------------------------
-- COMMON_AREAS
-- operating_hours y custom_fields almacenados como JSONB.
-- Su estructura TypeScript es compatible directamente.
-- ----------------------------------------------------------
CREATE TABLE public.common_areas (
  id                                TEXT          PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  name                              TEXT          NOT NULL,
  description                       TEXT          NOT NULL DEFAULT '',
  capacity                          INTEGER       NOT NULL CHECK (capacity >= 1),
  rental_cost                       NUMERIC       NOT NULL DEFAULT 0 CHECK (rental_cost >= 0),
  deposit_required                  NUMERIC       NOT NULL DEFAULT 0 CHECK (deposit_required >= 0),
  requires_deposit                  BOOLEAN       NOT NULL DEFAULT FALSE,
  cleanup_time_minutes              INTEGER       NOT NULL DEFAULT 0 CHECK (cleanup_time_minutes >= 0),
  max_reservations_per_unit_monthly INTEGER       NOT NULL DEFAULT 30 CHECK (max_reservations_per_unit_monthly >= 1),
  max_reservations_per_unit_daily   INTEGER       NOT NULL DEFAULT 1  CHECK (max_reservations_per_unit_daily >= 1),
  max_reservations_per_unit_weekly  INTEGER       NOT NULL DEFAULT 7  CHECK (max_reservations_per_unit_weekly >= 1),
  max_consecutive_hours             NUMERIC       NOT NULL DEFAULT 8  CHECK (max_consecutive_hours > 0),
  approval_mode                     approval_mode   NOT NULL DEFAULT 'MANUAL',
  concurrent_mode                   concurrent_mode NOT NULL DEFAULT 'EXCLUSIVE',
  custom_fields                     JSONB         NOT NULL DEFAULT '[]',
  operating_hours                   JSONB         NOT NULL,
  status                            area_status   NOT NULL DEFAULT 'ACTIVE',
  created_at                        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Regla de negocio: depósito solo aplica en modo MANUAL
  CONSTRAINT deposit_requires_manual
    CHECK (requires_deposit = FALSE OR approval_mode = 'MANUAL')
);

-- ----------------------------------------------------------
-- RESERVATIONS
-- reference_number se genera automáticamente por trigger (005_triggers.sql).
-- ----------------------------------------------------------
CREATE TABLE public.reservations (
  id                          TEXT               PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  reference_number            TEXT               UNIQUE,
  area_id                     TEXT               NOT NULL REFERENCES public.common_areas(id),
  unit_id                     TEXT               NOT NULL REFERENCES public.units(id),
  user_id                     TEXT               NOT NULL REFERENCES public.users(id),
  requested_at                TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
  start_datetime              TIMESTAMPTZ        NOT NULL,
  end_datetime                TIMESTAMPTZ        NOT NULL,
  status                      reservation_status NOT NULL,
  attendees                   INTEGER            NOT NULL DEFAULT 1 CHECK (attendees >= 1),
  custom_field_values         JSONB,
  deposit_receipt_url         TEXT,
  deposit_receipt_uploaded_at TIMESTAMPTZ,
  deposit_status              deposit_status,
  approved_by                 TEXT               REFERENCES public.users(id),
  approved_at                 TIMESTAMPTZ,
  rejected_reason             TEXT,
  cancelled_at                TIMESTAMPTZ,
  notes                       TEXT,

  CONSTRAINT end_after_start CHECK (end_datetime > start_datetime)
);

-- ----------------------------------------------------------
-- AREA_BLOCKS
-- Bloqueos de mantenimiento sobre zonas comunes.
-- ----------------------------------------------------------
CREATE TABLE public.area_blocks (
  id             TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  area_id        TEXT        NOT NULL REFERENCES public.common_areas(id),
  reason         TEXT        NOT NULL,
  start_datetime TIMESTAMPTZ NOT NULL,
  end_datetime   TIMESTAMPTZ NOT NULL,
  created_by     TEXT        NOT NULL REFERENCES public.users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT block_end_after_start CHECK (end_datetime > start_datetime)
);

-- ----------------------------------------------------------
-- PQR_CATEGORIES
-- Catálogo del sistema. Determina prioridad y SLA de los tickets.
-- ----------------------------------------------------------
CREATE TABLE public.pqr_categories (
  id        TEXT              PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  type      pqr_category_type NOT NULL,
  name      TEXT              NOT NULL,
  sla_hours INTEGER           NOT NULL CHECK (sla_hours > 0),
  priority  pqr_priority      NOT NULL
);

-- ----------------------------------------------------------
-- PQR_TICKETS
-- reference_number se genera automáticamente por trigger (005_triggers.sql).
-- ----------------------------------------------------------
CREATE TABLE public.pqr_tickets (
  id                  TEXT         PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  reference_number    TEXT         UNIQUE,
  user_id             TEXT         NOT NULL REFERENCES public.users(id),
  unit_id             TEXT         NOT NULL REFERENCES public.units(id),
  category_id         TEXT         NOT NULL REFERENCES public.pqr_categories(id),
  subject             TEXT         NOT NULL,
  description         TEXT         NOT NULL,
  status              pqr_status   NOT NULL DEFAULT 'OPEN',
  priority            pqr_priority NOT NULL,
  custom_field_values JSONB,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  sla_deadline        TIMESTAMPTZ  NOT NULL,
  assigned_to         TEXT         REFERENCES public.users(id),
  rejection_count     INTEGER      NOT NULL DEFAULT 0 CHECK (rejection_count >= 0),
  csat_rating         INTEGER      CHECK (csat_rating BETWEEN 1 AND 5),
  closed_at           TIMESTAMPTZ
);

-- ----------------------------------------------------------
-- PQR_MESSAGES
-- sender_id es TEXT nullable (no FK) para soportar el valor
-- literal 'SYSTEM' en eventos automáticos del sistema.
-- ----------------------------------------------------------
CREATE TABLE public.pqr_messages (
  id           TEXT         PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  ticket_id    TEXT         NOT NULL REFERENCES public.pqr_tickets(id),
  sender_id    TEXT,
  sender_role  sender_role  NOT NULL,
  message_type message_type NOT NULL,
  content      TEXT         NOT NULL,
  attachments  JSONB,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  read_at      TIMESTAMPTZ
);

-- ----------------------------------------------------------
-- PQR_ATTACHMENTS
-- storage_path apunta a Supabase Storage (bucket pqr-attachments).
-- Reemplaza data_base64 del modelo mock.
-- ----------------------------------------------------------
CREATE TABLE public.pqr_attachments (
  id           TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  ticket_id    TEXT        NOT NULL REFERENCES public.pqr_tickets(id),
  message_id   TEXT        REFERENCES public.pqr_messages(id),
  filename     TEXT        NOT NULL,
  mime_type    TEXT        NOT NULL,
  storage_path TEXT        NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------
-- PQR_SURVEYS
-- Un solo CSAT por ticket (UNIQUE en ticket_id).
-- ----------------------------------------------------------
CREATE TABLE public.pqr_surveys (
  id         TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  ticket_id  TEXT        NOT NULL UNIQUE REFERENCES public.pqr_tickets(id),
  user_id    TEXT        NOT NULL REFERENCES public.users(id),
  rating     INTEGER     NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
