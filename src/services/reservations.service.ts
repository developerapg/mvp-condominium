import type { CommonArea, Reservation, AreaBlock, DepositStatus } from '@/domain/types/mock-database.types'
import { db } from '@/mocks/mock-local-repository'
import { mockNetworkDelay } from '@/mocks/utils/mock-network-delay'
import { newId } from '@/mocks/utils/new-id'

export async function getCommonAreas(): Promise<CommonArea[]> {
  await mockNetworkDelay()
  return db.snapshot().common_areas
}

export async function getReservations(): Promise<Reservation[]> {
  await mockNetworkDelay()
  return db.snapshot().reservations
}

export async function getAreaBlocks(): Promise<AreaBlock[]> {
  await mockNetworkDelay()
  return db.snapshot().area_blocks
}

export async function createReservation(
  data: Pick<Reservation, 'area_id' | 'unit_id' | 'user_id' | 'start_datetime' | 'end_datetime' | 'attendees'> & {
    custom_field_values?: Record<string, string>
  },
): Promise<Reservation> {
  await mockNetworkDelay()
  const { common_areas } = db.snapshot()
  const area = common_areas.find((a) => a.id === data.area_id)

  if (!area) throw new Error('Zona no encontrada')

  const isAutoApprove = area.approval_mode === 'AUTO'
  const requiresDeposit = area.requires_deposit && area.deposit_required > 0

  let status: Reservation['status'] = 'PENDING_DEPOSIT'
  let depositStatus: DepositStatus | undefined = undefined

  if (isAutoApprove) {
    status = 'APPROVED'
    depositStatus = 'RETURNED'
  } else if (!requiresDeposit) {
    status = 'PENDING_APPROVAL'
  }

  const reservation: Reservation = {
    ...data,
    id: newId('res'),
    requested_at: new Date().toISOString(),
    status,
    ...(depositStatus && { deposit_status: depositStatus }),
    ...(isAutoApprove && { approved_at: new Date().toISOString() }),
    custom_field_values: data.custom_field_values,
  }
  db.update('reservations', (items) => [...items, reservation])
  return reservation
}

export async function confirmDeposit(id: string): Promise<Reservation> {
  await mockNetworkDelay()
  return _updateStatus(id, 'PENDING_APPROVAL', {
    deposit_receipt_url: `mock://receipt_${id}`,
    deposit_receipt_uploaded_at: new Date().toISOString(),
    deposit_status: 'RECEIVED' as const,
  })
}

export async function approveReservation(id: string, adminId: string): Promise<Reservation> {
  await mockNetworkDelay()
  const { reservations, common_areas } = db.snapshot()
  const reservation = reservations.find((r) => r.id === id)
  if (!reservation) throw new Error('Reserva no encontrada')

  const area = common_areas.find((a) => a.id === reservation.area_id)
  const requiresDeposit = area?.requires_deposit && area.deposit_required > 0
  const depositStatus = requiresDeposit ? ('RECEIVED' as const) : undefined

  return _updateStatus(id, 'APPROVED', {
    approved_by: adminId,
    approved_at: new Date().toISOString(),
    ...(depositStatus && { deposit_status: depositStatus }),
  })
}

export async function rejectReservation(id: string, reason: string): Promise<Reservation> {
  await mockNetworkDelay()
  return _updateStatus(id, 'REJECTED', {
    rejected_reason: reason,
    deposit_status: 'RETURNED' as const,
  })
}

export async function cancelReservation(id: string): Promise<Reservation> {
  await mockNetworkDelay()
  const reservation = db.snapshot().reservations.find((r) => r.id === id)
  if (!reservation) throw new Error('Reserva no encontrada')
  const hoursUntil = (new Date(reservation.start_datetime).getTime() - Date.now()) / 3_600_000
  if (hoursUntil < 24) throw new Error('Solo puedes cancelar con más de 24 horas de anticipación')
  return _updateStatus(id, 'CANCELLED', { cancelled_at: new Date().toISOString() })
}

export async function createAreaBlock(
  data: Pick<AreaBlock, 'area_id' | 'reason' | 'start_datetime' | 'end_datetime' | 'created_by'>,
): Promise<AreaBlock> {
  await mockNetworkDelay()
  const block: AreaBlock = { ...data, id: newId('blk'), created_at: new Date().toISOString() }
  db.update('area_blocks', (items) => [...items, block])
  return block
}

export async function deleteAreaBlock(id: string): Promise<void> {
  await mockNetworkDelay()
  db.update('area_blocks', (items) => items.filter((b) => b.id !== id))
}

export async function createCommonArea(
  data: Omit<CommonArea, 'id' | 'created_at'>,
): Promise<CommonArea> {
  await mockNetworkDelay()
  const area: CommonArea = { ...data, id: newId('area'), created_at: new Date().toISOString() }
  db.update('common_areas', (items) => [...items, area])
  return area
}

export async function updateCommonAreaStatus(
  id: string,
  status: CommonArea['status'],
): Promise<CommonArea> {
  await mockNetworkDelay()
  let updated: CommonArea | undefined
  db.update('common_areas', (items) =>
    items.map((a) => {
      if (a.id !== id) return a
      updated = { ...a, status }
      return updated
    }),
  )
  if (!updated) throw new Error('Zona no encontrada')
  return updated
}

export async function updateCommonArea(
  id: string,
  patch: Partial<Omit<CommonArea, 'id' | 'created_at'>>,
): Promise<CommonArea> {
  await mockNetworkDelay()
  let updated: CommonArea | undefined
  db.update('common_areas', (items) =>
    items.map((a) => {
      if (a.id !== id) return a
      updated = { ...a, ...patch }
      return updated
    }),
  )
  if (!updated) throw new Error('Zona no encontrada')
  return updated
}

export async function getOccupancy(
  areaId: string,
  startDatetime: string,
  endDatetime: string,
): Promise<number> {
  await mockNetworkDelay()
  const { reservations } = db.snapshot()
  const startTime = new Date(startDatetime).getTime()
  const endTime = new Date(endDatetime).getTime()

  const overlapping = reservations.filter((r) => {
    if (r.area_id !== areaId) return false
    if (!['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT'].includes(r.status)) return false

    const rStart = new Date(r.start_datetime).getTime()
    const rEnd = new Date(r.end_datetime).getTime()
    return rStart < endTime && rEnd > startTime
  })

  return overlapping.reduce((sum, r) => sum + r.attendees, 0)
}

export interface ReservationConstraintError {
  type: 'capacity' | 'daily_limit' | 'weekly_limit' | 'monthly_limit' | 'consecutive_hours' | 'conflict'
  message: string
}

export async function validateReservationConstraints(
  area: CommonArea,
  unitId: string,
  startDatetime: string,
  endDatetime: string,
  attendees: number,
): Promise<ReservationConstraintError | null> {
  const { reservations, area_blocks } = db.snapshot()
  const startDate = new Date(startDatetime)
  const endDate = new Date(endDatetime)
  const startTime = startDate.getTime()
  const endTime = endDate.getTime()

  // 0. Solapamiento con AreaBlock (R-05)
  const blockConflict = area_blocks.some((b) => {
    if (b.area_id !== area.id) return false
    const bStart = new Date(b.start_datetime).getTime()
    const bEnd = new Date(b.end_datetime).getTime()
    return startTime < bEnd && endTime > bStart
  })
  if (blockConflict) {
    return {
      type: 'conflict',
      message: 'El horario seleccionado está bloqueado por mantenimiento.',
    }
  }

  // 1. Capacidad en modo SHARED_CAPPED
  if (area.concurrent_mode === 'SHARED_CAPPED') {
    const occupancy = await getOccupancy(area.id, startDatetime, endDatetime)
    if (occupancy + attendees > area.capacity) {
      return {
        type: 'capacity',
        message: `Cupo insuficiente. Espacio disponible: ${area.capacity - occupancy} personas.`,
      }
    }
  }

  // 2. Conflicto de horario en modo EXCLUSIVE
  if (area.concurrent_mode === 'EXCLUSIVE') {
    const cleanupMs = area.cleanup_time_minutes * 60_000
    const conflict = reservations.some((r) => {
      if (r.area_id !== area.id) return false
      if (!['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT'].includes(r.status)) return false

      const rStart = new Date(r.start_datetime).getTime()
      const rEnd = new Date(r.end_datetime).getTime() + cleanupMs
      return startTime < rEnd && endTime + cleanupMs > rStart
    })
    if (conflict) {
      return {
        type: 'conflict',
        message: 'El horario se solapa con otra reserva o tiempo de limpieza.',
      }
    }
  }

  // 3. Límite de horas consecutivas
  const durationHours = (endTime - startTime) / 3_600_000
  if (durationHours > area.max_consecutive_hours) {
    return {
      type: 'consecutive_hours',
      message: `Máximo ${area.max_consecutive_hours} horas consecutivas permitidas.`,
    }
  }

  // 4. Reservas por día
  const sameDay = reservations.filter((r) => {
    if (r.area_id !== area.id || r.unit_id !== unitId) return false
    if (!['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT'].includes(r.status)) return false

    const rDate = new Date(r.start_datetime)
    return (
      rDate.getFullYear() === startDate.getFullYear() &&
      rDate.getMonth() === startDate.getMonth() &&
      rDate.getDate() === startDate.getDate()
    )
  })
  if (sameDay.length >= area.max_reservations_per_unit_daily) {
    return {
      type: 'daily_limit',
      message: `Límite de ${area.max_reservations_per_unit_daily} reserva(s) por día alcanzado.`,
    }
  }

  // 5. Reservas por semana (ISO week)
  const getISOWeek = (date: Date): number => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
    const dayNum = d.getUTCDay() || 7
    d.setUTCDate(d.getUTCDate() + 4 - dayNum)
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7)
  }

  const sameWeek = reservations.filter((r) => {
    if (r.area_id !== area.id || r.unit_id !== unitId) return false
    if (!['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT'].includes(r.status)) return false

    const rDate = new Date(r.start_datetime)
    return (
      rDate.getFullYear() === startDate.getFullYear() &&
      getISOWeek(rDate) === getISOWeek(startDate)
    )
  })
  if (sameWeek.length >= area.max_reservations_per_unit_weekly) {
    return {
      type: 'weekly_limit',
      message: `Límite de ${area.max_reservations_per_unit_weekly} reserva(s) por semana alcanzado.`,
    }
  }

  // 6. Reservas por mes
  const sameMonth = reservations.filter((r) => {
    if (r.area_id !== area.id || r.unit_id !== unitId) return false
    if (!['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT'].includes(r.status)) return false

    const rDate = new Date(r.start_datetime)
    return (
      rDate.getFullYear() === startDate.getFullYear() &&
      rDate.getMonth() === startDate.getMonth()
    )
  })
  if (sameMonth.length >= area.max_reservations_per_unit_monthly) {
    return {
      type: 'monthly_limit',
      message: `Límite de ${area.max_reservations_per_unit_monthly} reserva(s) por mes alcanzado.`,
    }
  }

  return null
}

function _updateStatus(
  id: string,
  status: Reservation['status'],
  extra?: Partial<Reservation>,
): Reservation {
  let updated: Reservation | undefined
  db.update('reservations', (items) =>
    items.map((r) => {
      if (r.id !== id) return r
      updated = { ...r, status, ...extra }
      return updated
    }),
  )
  if (!updated) throw new Error('Reserva no encontrada')
  return updated
}
