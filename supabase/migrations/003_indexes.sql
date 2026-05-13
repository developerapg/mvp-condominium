-- ============================================================
-- 003_indexes.sql
-- Índices de performance.
-- El índice compuesto sobre reservations es crítico para la
-- RPC get_occupancy (overlap de rangos de fechas).
-- ============================================================

-- USERS
CREATE INDEX idx_users_auth_id   ON public.users(auth_id);
CREATE INDEX idx_users_status     ON public.users(status);
CREATE INDEX idx_users_role       ON public.users(role);

-- UNITS
CREATE INDEX idx_units_building   ON public.units(building_id);

-- OWNERSHIPS
CREATE INDEX idx_ownerships_user  ON public.ownerships(user_id);
CREATE INDEX idx_ownerships_unit  ON public.ownerships(unit_id);
CREATE INDEX idx_ownerships_status ON public.ownerships(status);

-- COMMON_AREAS
CREATE INDEX idx_areas_status     ON public.common_areas(status);

-- RESERVATIONS
-- Índice compuesto para la validación de overlap (get_occupancy RPC).
-- Cubre: filtro por área + rango de fechas + estado.
CREATE INDEX idx_reservations_overlap
  ON public.reservations(area_id, start_datetime, end_datetime);

CREATE INDEX idx_reservations_user   ON public.reservations(user_id);
CREATE INDEX idx_reservations_unit   ON public.reservations(unit_id);
CREATE INDEX idx_reservations_status ON public.reservations(status);

-- AREA_BLOCKS
CREATE INDEX idx_blocks_area       ON public.area_blocks(area_id);

-- PQR_TICKETS
CREATE INDEX idx_pqr_tickets_user     ON public.pqr_tickets(user_id);
CREATE INDEX idx_pqr_tickets_status   ON public.pqr_tickets(status);
CREATE INDEX idx_pqr_tickets_assigned ON public.pqr_tickets(assigned_to);
-- Para el dashboard SLA: tickets cuyo deadline ya pasó
CREATE INDEX idx_pqr_tickets_sla      ON public.pqr_tickets(sla_deadline)
  WHERE status NOT IN ('CLOSED', 'FORCE_CLOSED');

-- PQR_MESSAGES
CREATE INDEX idx_pqr_messages_ticket  ON public.pqr_messages(ticket_id);
CREATE INDEX idx_pqr_messages_created ON public.pqr_messages(ticket_id, created_at);

-- PQR_ATTACHMENTS
CREATE INDEX idx_pqr_attachments_ticket  ON public.pqr_attachments(ticket_id);
CREATE INDEX idx_pqr_attachments_message ON public.pqr_attachments(message_id);
