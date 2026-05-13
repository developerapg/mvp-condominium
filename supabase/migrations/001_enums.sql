-- ============================================================
-- 001_enums.sql
-- Tipos ENUM del dominio de negocio.
-- Cada ENUM refleja un conjunto cerrado de valores válidos
-- definido en las reglas de negocio (BUSINESS_RULES.md).
-- ============================================================

-- Usuarios
CREATE TYPE user_role     AS ENUM ('ADMIN', 'OWNER');
CREATE TYPE user_status   AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');
CREATE TYPE relationship_type AS ENUM ('OWNER', 'TENANT', 'RESIDENT');

-- Infraestructura física
CREATE TYPE building_type AS ENUM ('TOWER', 'BLOCK');
CREATE TYPE unit_type     AS ENUM ('APARTMENT', 'PARKING', 'STORAGE');

-- Zonas comunes y reservaciones
CREATE TYPE approval_mode    AS ENUM ('AUTO', 'MANUAL');
CREATE TYPE concurrent_mode  AS ENUM ('EXCLUSIVE', 'SHARED', 'SHARED_CAPPED');
CREATE TYPE area_status      AS ENUM ('ACTIVE', 'MAINTENANCE');

CREATE TYPE reservation_status AS ENUM (
  'PENDING_DEPOSIT',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
  'COMPLETED'
);

CREATE TYPE deposit_status AS ENUM ('PENDING', 'RECEIVED', 'RETURNED', 'RETAINED');

-- PQR
CREATE TYPE pqr_priority AS ENUM ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW');

CREATE TYPE pqr_category_type AS ENUM (
  'EMERGENCY',
  'COMPLAINT_URGENT',
  'COMPLAINT',
  'REQUEST',
  'SUGGESTION'
);

CREATE TYPE pqr_status AS ENUM (
  'OPEN',
  'IN_REVIEW',
  'PENDING_OWNER',
  'RESOLVED_PENDING_ACCEPTANCE',
  'CLOSED',
  'FORCE_CLOSED'
);

CREATE TYPE message_type AS ENUM ('USER_MESSAGE', 'SYSTEM_EVENT');
CREATE TYPE sender_role  AS ENUM ('ADMIN', 'OWNER', 'SYSTEM');
