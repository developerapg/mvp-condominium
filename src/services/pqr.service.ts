import type { PqrTicket, PqrCategory, PqrMessage, PqrAttachment, PqrSurvey } from '@/domain/types/mock-database.types'
import { db } from '@/mocks/mock-local-repository'
import { mockNetworkDelay } from '@/mocks/utils/mock-network-delay'
import { newId } from '@/mocks/utils/new-id'

export async function getCategories(): Promise<PqrCategory[]> {
  await mockNetworkDelay()
  return db.snapshot().pqr_categories
}

export async function getTickets(): Promise<PqrTicket[]> {
  await mockNetworkDelay()
  return db.snapshot().pqr_tickets
}

export async function getTicket(id: string): Promise<PqrTicket> {
  await mockNetworkDelay()
  const ticket = db.snapshot().pqr_tickets.find((t) => t.id === id)
  if (!ticket) throw new Error('Ticket no encontrado')
  return ticket
}

export async function getMessages(ticketId: string): Promise<PqrMessage[]> {
  await mockNetworkDelay()
  return db.snapshot().pqr_messages.filter((m) => m.ticket_id === ticketId)
}

export async function getAttachments(ticketId: string): Promise<PqrAttachment[]> {
  await mockNetworkDelay()
  return db.snapshot().pqr_attachments.filter((a) => a.ticket_id === ticketId)
}

export async function getSurvey(ticketId: string): Promise<PqrSurvey | null> {
  await mockNetworkDelay()
  const survey = db.snapshot().pqr_surveys.find((s) => s.ticket_id === ticketId)
  return survey || null
}

export async function createTicket(data: {
  unit_id: string
  user_id: string
  category_id: string
  subject: string
  description: string
}): Promise<PqrTicket> {
  await mockNetworkDelay()
  const categories = db.snapshot().pqr_categories
  const category = categories.find((c) => c.id === data.category_id)
  if (!category) throw new Error('Categoría no encontrada')

  const slaDeadline = new Date()
  slaDeadline.setHours(slaDeadline.getHours() + category.sla_hours)

  const ticket: PqrTicket = {
    id: newId('pqr'),
    unit_id: data.unit_id,
    user_id: data.user_id,
    category_id: data.category_id,
    subject: data.subject,
    description: data.description,
    status: 'OPEN',
    priority: category.priority,
    created_at: new Date().toISOString(),
    sla_deadline: slaDeadline.toISOString(),
    rejection_count: 0,
  }

  db.update('pqr_tickets', (items) => [...items, ticket])

  const systemMsg: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticket.id,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: `Ticket radicado con prioridad ${category.priority}. SLA: ${category.sla_hours} horas.`,
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, systemMsg])

  return ticket
}

export async function addMessage(
  ticketId: string,
  content: string,
  senderId: string,
  senderRole: 'ADMIN' | 'OWNER',
): Promise<PqrMessage> {
  await mockNetworkDelay()
  const message: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticketId,
    sender_id: senderId,
    sender_role: senderRole,
    message_type: 'USER_MESSAGE',
    content,
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, message])
  return message
}

export async function assignAndReview(ticketId: string, adminId: string): Promise<PqrTicket> {
  await mockNetworkDelay()
  let updated: PqrTicket | undefined
  db.update('pqr_tickets', (items) =>
    items.map((t) => {
      if (t.id !== ticketId) return t
      updated = { ...t, status: 'IN_REVIEW' as const, assigned_to: adminId }
      return updated
    }),
  )
  if (!updated) throw new Error('Ticket no encontrado')

  const event: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticketId,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: 'Asignado a administrador. Revisión iniciada.',
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, event])

  return updated
}

export async function proposeSolution(ticketId: string): Promise<PqrTicket> {
  await mockNetworkDelay()

  let updated: PqrTicket | undefined
  db.update('pqr_tickets', (items) =>
    items.map((t) => {
      if (t.id !== ticketId) return t
      updated = { ...t, status: 'PENDING_OWNER' as const }
      return updated
    }),
  )
  if (!updated) throw new Error('Ticket no encontrado')

  const event: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticketId,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: 'Solución propuesta. Esperando respuesta del propietario.',
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, event])

  return updated
}

export async function acceptSolution(ticketId: string): Promise<PqrTicket> {
  await mockNetworkDelay()
  let updated: PqrTicket | undefined
  db.update('pqr_tickets', (items) =>
    items.map((t) => {
      if (t.id !== ticketId) return t
      updated = { ...t, status: 'RESOLVED_PENDING_ACCEPTANCE' as const }
      return updated
    }),
  )
  if (!updated) throw new Error('Ticket no encontrado')

  const event: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticketId,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: 'Solución aceptada por el propietario. Esperando confirmación de cierre.',
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, event])

  return updated
}

export async function rejectSolution(ticketId: string): Promise<PqrTicket> {
  await mockNetworkDelay()
  let updated: PqrTicket | undefined
  db.update('pqr_tickets', (items) =>
    items.map((t) => {
      if (t.id !== ticketId) return t
      const newRejectionCount = (t.rejection_count || 0) + 1
      if (newRejectionCount >= 3) {
        updated = { ...t, status: 'FORCE_CLOSED' as const, rejection_count: newRejectionCount, closed_at: new Date().toISOString() }
      } else {
        updated = { ...t, status: 'OPEN' as const, rejection_count: newRejectionCount }
      }
      return updated
    }),
  )
  if (!updated) throw new Error('Ticket no encontrado')

  const event: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticketId,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: updated.rejection_count >= 3
      ? `Ticket cerrado a la fuerza tras ${updated.rejection_count} rechazos consecutivos.`
      : `Propietario rechazó solución (${updated.rejection_count}/2). Volviendo a OPEN.`,
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, event])

  return updated
}

export async function confirmClose(ticketId: string): Promise<PqrTicket> {
  await mockNetworkDelay()
  let updated: PqrTicket | undefined
  db.update('pqr_tickets', (items) =>
    items.map((t) => {
      if (t.id !== ticketId) return t
      updated = { ...t, status: 'CLOSED' as const, closed_at: new Date().toISOString() }
      return updated
    }),
  )
  if (!updated) throw new Error('Ticket no encontrado')

  const event: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticketId,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: 'Ticket cerrado. Por favor completa la encuesta de satisfacción.',
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, event])

  return updated
}

export async function forceClose(ticketId: string): Promise<PqrTicket> {
  await mockNetworkDelay()
  let updated: PqrTicket | undefined
  db.update('pqr_tickets', (items) =>
    items.map((t) => {
      if (t.id !== ticketId) return t
      updated = { ...t, status: 'FORCE_CLOSED' as const, closed_at: new Date().toISOString() }
      return updated
    }),
  )
  if (!updated) throw new Error('Ticket no encontrado')

  const event: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticketId,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: 'Ticket cerrado a la fuerza por administrador.',
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, event])

  return updated
}

export async function submitSurvey(
  ticketId: string,
  userId: string,
  rating: number,
  comment?: string,
): Promise<PqrSurvey> {
  await mockNetworkDelay()
  const survey: PqrSurvey = {
    id: newId('survey'),
    ticket_id: ticketId,
    user_id: userId,
    rating,
    comment,
    created_at: new Date().toISOString(),
  }
  db.update('pqr_surveys', (items) => [...items, survey])

  db.update('pqr_tickets', (items) =>
    items.map((t) => (t.id === ticketId ? { ...t, csat_rating: rating } : t)),
  )

  return survey
}

export async function getUnreadCount(userId: string, role: 'ADMIN' | 'OWNER'): Promise<number> {
  await mockNetworkDelay()
  const { pqr_tickets } = db.snapshot()

  if (role === 'ADMIN') {
    return pqr_tickets.filter((t) => ['OPEN', 'PENDING_OWNER'].includes(t.status)).length
  } else {
    return pqr_tickets.filter((t) => t.user_id === userId && t.status === 'PENDING_OWNER').length
  }
}
export async function getPqrCategories(): Promise<PqrCategory[]> {
  await mockNetworkDelay()
  return db.snapshot().pqr_categories
}

export async function getPqrTickets(): Promise<PqrTicket[]> {
  await mockNetworkDelay()
  return db.snapshot().pqr_tickets
}

export async function getPqrTicket(id: string): Promise<PqrTicket> {
  await mockNetworkDelay()
  const ticket = db.snapshot().pqr_tickets.find((t) => t.id === id)
  if (!ticket) throw new Error('Ticket no encontrado')
  return ticket
}

export async function getPqrMessages(ticketId: string): Promise<PqrMessage[]> {
  await mockNetworkDelay()
  return db.snapshot().pqr_messages.filter((m) => m.ticket_id === ticketId)
}

export async function createPqrTicket(
  data: Pick<PqrTicket, 'user_id' | 'unit_id' | 'category_id' | 'subject' | 'description'>,
): Promise<PqrTicket> {
  await mockNetworkDelay()
  const { pqr_categories, pqr_tickets } = db.snapshot()
  const category = pqr_categories.find((c) => c.id === data.category_id)
  if (!category) throw new Error('Categoría no encontrada')

  const now = new Date()
  const slaDeadline = new Date(now.getTime() + category.sla_hours * 60 * 60 * 1000)
  const year = now.getFullYear()
  const seq = String(pqr_tickets.length + 1).padStart(3, '0')

  const ticket: PqrTicket = {
    ...data,
    id: `PQR-${year}-${seq}`,
    status: 'OPEN',
    priority: category.priority,
    created_at: now.toISOString(),
    sla_deadline: slaDeadline.toISOString(),
    rejection_count: 0,
  }

  const systemMessage: PqrMessage = {
    id: newId('msg'),
    ticket_id: ticket.id,
    sender_id: 'SYSTEM',
    sender_role: 'SYSTEM',
    message_type: 'SYSTEM_EVENT',
    content: `Ticket radicado con prioridad ${category.priority}. SLA: ${category.sla_hours} horas.`,
    created_at: now.toISOString(),
  }

  db.update('pqr_tickets', (items) => [...items, ticket])
  db.update('pqr_messages', (items) => [...items, systemMessage])

  return ticket
}

export async function addPqrMessage(
  data: Pick<PqrMessage, 'ticket_id' | 'sender_id' | 'sender_role' | 'content'>,
): Promise<PqrMessage> {
  await mockNetworkDelay()
  const message: PqrMessage = {
    ...data,
    id: newId('msg'),
    message_type: 'USER_MESSAGE',
    created_at: new Date().toISOString(),
  }
  db.update('pqr_messages', (items) => [...items, message])
  return message
}

export async function submitPqrSurvey(
  data: Pick<PqrSurvey, 'ticket_id' | 'user_id' | 'rating' | 'comment'>,
): Promise<PqrSurvey> {
  await mockNetworkDelay()
  const survey: PqrSurvey = {
    ...data,
    id: newId('survey'),
    created_at: new Date().toISOString(),
  }
  db.update('pqr_surveys', (items) => [...items, survey])
  return survey
}
