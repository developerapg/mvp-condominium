import type { PqrTicket, PqrCategory, PqrMessage, PqrAttachment, PqrSurvey } from '@/domain/types/domain.types'
import { supabase } from '@/lib/supabase'
import { mapSupabaseError } from '@/lib/supabase-errors'

// ---------------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------------

async function _updateTicket(
  ticketId: string,
  patch: Partial<PqrTicket>,
): Promise<PqrTicket> {
  const { data, error } = await supabase
    .from('pqr_tickets')
    .update(patch)
    .eq('id', ticketId)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as PqrTicket
}

async function _insertSystemEvent(ticketId: string, content: string): Promise<void> {
  const { error } = await supabase
    .from('pqr_messages')
    .insert({
      ticket_id: ticketId,
      sender_id: null,
      sender_role: 'SYSTEM',
      message_type: 'SYSTEM_EVENT',
      content,
    })
  if (error) throw mapSupabaseError(error)
}

// ---------------------------------------------------------------------------
// READS
// ---------------------------------------------------------------------------

export async function getCategories(): Promise<PqrCategory[]> {
  const { data, error } = await supabase
    .from('pqr_categories')
    .select('*')
    .order('sla_hours')
  if (error) throw mapSupabaseError(error)
  return data as PqrCategory[]
}

export async function getTickets(): Promise<PqrTicket[]> {
  const { data, error } = await supabase
    .from('pqr_tickets')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw mapSupabaseError(error)
  return data as PqrTicket[]
}

export async function getTicket(id: string): Promise<PqrTicket> {
  const { data, error } = await supabase
    .from('pqr_tickets')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw mapSupabaseError(error)
  return data as PqrTicket
}

export async function getMessages(ticketId: string): Promise<PqrMessage[]> {
  const { data, error } = await supabase
    .from('pqr_messages')
    .select('*')
    .eq('ticket_id', ticketId)
    .order('created_at')
  if (error) throw mapSupabaseError(error)
  return data as PqrMessage[]
}

export async function getAttachments(ticketId: string): Promise<PqrAttachment[]> {
  const { data, error } = await supabase
    .from('pqr_attachments')
    .select('*')
    .eq('ticket_id', ticketId)
    .order('created_at')
  if (error) throw mapSupabaseError(error)
  return data as PqrAttachment[]
}

export async function getSurvey(ticketId: string): Promise<PqrSurvey | null> {
  const { data, error } = await supabase
    .from('pqr_surveys')
    .select('*')
    .eq('ticket_id', ticketId)
    .maybeSingle()
  if (error) throw mapSupabaseError(error)
  return data as PqrSurvey | null
}

export async function getUnreadCount(userId: string, role: 'ADMIN' | 'OWNER'): Promise<number> {
  if (role === 'ADMIN') {
    const { count, error } = await supabase
      .from('pqr_tickets')
      .select('*', { count: 'exact', head: true })
      .in('status', ['OPEN', 'PENDING_OWNER'])
    if (error) throw mapSupabaseError(error)
    return count ?? 0
  }

  const { count, error } = await supabase
    .from('pqr_tickets')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'PENDING_OWNER')
  if (error) throw mapSupabaseError(error)
  return count ?? 0
}

// ---------------------------------------------------------------------------
// CREATE TICKET
// Calcula sla_deadline desde category.sla_hours.
// El reference_number (PQR-YYYY-NNN) es generado por trigger en Postgres.
// ---------------------------------------------------------------------------

export async function createTicket(data: {
  unit_id: string
  user_id: string
  category_id: string
  subject: string
  description: string
}): Promise<PqrTicket> {
  const { data: category, error: catError } = await supabase
    .from('pqr_categories')
    .select('priority, sla_hours')
    .eq('id', data.category_id)
    .single()
  if (catError) throw mapSupabaseError(catError)

  const slaDeadline = new Date()
  slaDeadline.setHours(slaDeadline.getHours() + category.sla_hours)

  const { data: ticket, error } = await supabase
    .from('pqr_tickets')
    .insert({
      ...data,
      status: 'OPEN',
      priority: category.priority,
      sla_deadline: slaDeadline.toISOString(),
      rejection_count: 0,
    })
    .select()
    .single()
  if (error) throw mapSupabaseError(error)

  await _insertSystemEvent(
    ticket.id,
    `Ticket radicado con prioridad ${category.priority}. SLA: ${category.sla_hours} horas.`,
  )

  return ticket as PqrTicket
}

// ---------------------------------------------------------------------------
// MESSAGES
// ---------------------------------------------------------------------------

export async function addMessage(
  ticketId: string,
  content: string,
  senderId: string,
  senderRole: 'ADMIN' | 'OWNER',
): Promise<PqrMessage> {
  const { data, error } = await supabase
    .from('pqr_messages')
    .insert({
      ticket_id: ticketId,
      sender_id: senderId,
      sender_role: senderRole,
      message_type: 'USER_MESSAGE',
      content,
    })
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as PqrMessage
}

// ---------------------------------------------------------------------------
// STATE MACHINE
// Cada transiciÃ³n: update ticket + insert system event.
// ---------------------------------------------------------------------------

export async function assignAndReview(ticketId: string, adminId: string): Promise<PqrTicket> {
  const ticket = await _updateTicket(ticketId, { status: 'IN_REVIEW', assigned_to: adminId })
  await _insertSystemEvent(ticketId, 'Asignado a administrador. Revisión iniciada.')
  return ticket
}

export async function proposeSolution(ticketId: string): Promise<PqrTicket> {
  const ticket = await _updateTicket(ticketId, { status: 'PENDING_OWNER' })
  await _insertSystemEvent(ticketId, 'Solución propuesta. Esperando respuesta del propietario.')
  return ticket
}

export async function acceptSolution(ticketId: string): Promise<PqrTicket> {
  const ticket = await _updateTicket(ticketId, { status: 'RESOLVED_PENDING_ACCEPTANCE' })
  await _insertSystemEvent(ticketId, 'Solución aceptada por el propietario. Esperando confirmación de cierre.')
  return ticket
}

// rejectSolution: lee rejection_count actual de DB para evitar race conditions.
export async function rejectSolution(ticketId: string): Promise<PqrTicket> {
  const { data: current, error: readError } = await supabase
    .from('pqr_tickets')
    .select('rejection_count')
    .eq('id', ticketId)
    .single()
  if (readError) throw mapSupabaseError(readError)

  const newCount = (current.rejection_count ?? 0) + 1
  const isForceClosed = newCount >= 3

  const patch: Partial<PqrTicket> = isForceClosed
    ? { status: 'FORCE_CLOSED', rejection_count: newCount, closed_at: new Date().toISOString() }
    : { status: 'OPEN', rejection_count: newCount }

  const ticket = await _updateTicket(ticketId, patch)

  await _insertSystemEvent(
    ticketId,
    isForceClosed
      ? `Ticket cerrado a la fuerza tras ${newCount} rechazos consecutivos.`
      : `Propietario rechazÃ³ soluciÃ³n (${newCount}/2). Volviendo a OPEN.`,
  )

  return ticket
}

export async function confirmClose(ticketId: string): Promise<PqrTicket> {
  const ticket = await _updateTicket(ticketId, {
    status: 'CLOSED',
    closed_at: new Date().toISOString(),
  })
  await _insertSystemEvent(ticketId, 'Ticket cerrado. Por favor completa la encuesta de satisfacciÃ³n.')
  return ticket
}

export async function forceClose(ticketId: string): Promise<PqrTicket> {
  const ticket = await _updateTicket(ticketId, {
    status: 'FORCE_CLOSED',
    closed_at: new Date().toISOString(),
  })
  await _insertSystemEvent(ticketId, 'Ticket cerrado a la fuerza por administrador.')
  return ticket
}

// ---------------------------------------------------------------------------
// SURVEY
// Insert en pqr_surveys + update csat_rating en el ticket.
// ---------------------------------------------------------------------------

export async function submitSurvey(
  ticketId: string,
  userId: string,
  rating: number,
  comment?: string,
): Promise<PqrSurvey> {
  const { data: survey, error: surveyError } = await supabase
    .from('pqr_surveys')
    .insert({ ticket_id: ticketId, user_id: userId, rating, comment })
    .select()
    .single()
  if (surveyError) throw mapSupabaseError(surveyError)

  await _updateTicket(ticketId, { csat_rating: rating })

  return survey as PqrSurvey
}

