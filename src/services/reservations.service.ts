import type { CommonArea, Reservation, AreaBlock, DepositStatus } from '@/domain/types/domain.types'
import { supabase } from '@/lib/supabase'
import { mapSupabaseError } from '@/lib/supabase-errors'

// ---------------------------------------------------------------------------
// READS
// ---------------------------------------------------------------------------

export async function getCommonAreas(): Promise<CommonArea[]> {
  const { data, error } = await supabase
    .from('common_areas')
    .select('*')
    .order('name')
  if (error) throw mapSupabaseError(error)
  return data as CommonArea[]
}

export async function getReservations(): Promise<Reservation[]> {
  const { data, error } = await supabase
    .from('reservations')
    .select('*')
    .order('start_datetime', { ascending: false })
  if (error) throw mapSupabaseError(error)
  return data as Reservation[]
}

export async function getAreaBlocks(): Promise<AreaBlock[]> {
  const { data, error } = await supabase
    .from('area_blocks')
    .select('*')
    .order('start_datetime')
  if (error) throw mapSupabaseError(error)
  return data as AreaBlock[]
}

// ---------------------------------------------------------------------------
// getOccupancy â€” RPC Postgres (SECURITY DEFINER)
// Retorna la suma de asistentes de reservaciones activas que se solapan
// con el rango [startDatetime, endDatetime) para un Ã¡rea.
// La lÃ³gica de overlap vive en el servidor (006_functions.sql).
// ---------------------------------------------------------------------------

export async function getOccupancy(
  areaId: string,
  startDatetime: string,
  endDatetime: string,
): Promise<number> {
  const { data, error } = await supabase.rpc('get_occupancy', {
    p_area_id: areaId,
    p_start_dt: startDatetime,
    p_end_dt: endDatetime,
  })
  if (error) throw mapSupabaseError(error)
  return (data as number) ?? 0
}

// ---------------------------------------------------------------------------
// RESERVATION LIFECYCLE
// ---------------------------------------------------------------------------

export async function createReservation(
  data: Pick<Reservation, 'area_id' | 'unit_id' | 'user_id' | 'start_datetime' | 'end_datetime' | 'attendees'> & {
    custom_field_values?: Record<string, string>
  },
): Promise<Reservation> {
  // Leer el Ã¡rea para determinar el status inicial
  const { data: area, error: areaError } = await supabase
    .from('common_areas')
    .select('approval_mode, requires_deposit, deposit_required')
    .eq('id', data.area_id)
    .single()
  if (areaError) throw mapSupabaseError(areaError)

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

  const payload: Record<string, unknown> = {
    ...data,
    status,
    ...(depositStatus && { deposit_status: depositStatus }),
    ...(isAutoApprove && { approved_at: new Date().toISOString() }),
  }

  const { data: created, error } = await supabase
    .from('reservations')
    .insert(payload)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return created as Reservation
}

export async function confirmDeposit(id: string): Promise<Reservation> {
  const { data, error } = await supabase
    .from('reservations')
    .update({
      status: 'PENDING_APPROVAL',
      deposit_receipt_url: `receipt_${id}`,
      deposit_receipt_uploaded_at: new Date().toISOString(),
      deposit_status: 'RECEIVED',
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as Reservation
}

export async function approveReservation(id: string, adminId: string): Promise<Reservation> {
  // Leer el Ã¡rea para determinar si requiere depÃ³sito
  const { data: reservation, error: resError } = await supabase
    .from('reservations')
    .select('area_id')
    .eq('id', id)
    .single()
  if (resError) throw mapSupabaseError(resError)

  const { data: area, error: areaError } = await supabase
    .from('common_areas')
    .select('requires_deposit, deposit_required')
    .eq('id', reservation.area_id)
    .single()
  if (areaError) throw mapSupabaseError(areaError)

  const requiresDeposit = area.requires_deposit && area.deposit_required > 0

  const { data, error } = await supabase
    .from('reservations')
    .update({
      status: 'APPROVED',
      approved_by: adminId,
      approved_at: new Date().toISOString(),
      ...(requiresDeposit && { deposit_status: 'RECEIVED' }),
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as Reservation
}

export async function rejectReservation(id: string, reason: string): Promise<Reservation> {
  const { data, error } = await supabase
    .from('reservations')
    .update({
      status: 'REJECTED',
      rejected_reason: reason,
      deposit_status: 'RETURNED',
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as Reservation
}

export async function cancelReservation(id: string): Promise<Reservation> {
  // Verificar regla de 24 horas antes de mutar
  const { data: reservation, error: readError } = await supabase
    .from('reservations')
    .select('start_datetime')
    .eq('id', id)
    .single()
  if (readError) throw mapSupabaseError(readError)

  const hoursUntil = (new Date(reservation.start_datetime).getTime() - Date.now()) / 3_600_000
  if (hoursUntil < 24) {
    throw new Error('Solo puedes cancelar con mÃ¡s de 24 horas de anticipaciÃ³n.')
  }

  const { data, error } = await supabase
    .from('reservations')
    .update({ status: 'CANCELLED', cancelled_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as Reservation
}

// ---------------------------------------------------------------------------
// AREA BLOCKS
// ---------------------------------------------------------------------------

export async function createAreaBlock(
  data: Pick<AreaBlock, 'area_id' | 'reason' | 'start_datetime' | 'end_datetime' | 'created_by'>,
): Promise<AreaBlock> {
  const { data: created, error } = await supabase
    .from('area_blocks')
    .insert(data)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return created as AreaBlock
}

export async function deleteAreaBlock(id: string): Promise<void> {
  const { error } = await supabase
    .from('area_blocks')
    .delete()
    .eq('id', id)
  if (error) throw mapSupabaseError(error)
}

// ---------------------------------------------------------------------------
// COMMON AREAS CRUD
// ---------------------------------------------------------------------------

export async function createCommonArea(
  data: Omit<CommonArea, 'id' | 'created_at'>,
): Promise<CommonArea> {
  const { data: created, error } = await supabase
    .from('common_areas')
    .insert(data)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return created as CommonArea
}

export async function updateCommonAreaStatus(
  id: string,
  status: CommonArea['status'],
): Promise<CommonArea> {
  const { data, error } = await supabase
    .from('common_areas')
    .update({ status })
    .eq('id', id)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as CommonArea
}

export async function updateCommonArea(
  id: string,
  patch: Partial<Omit<CommonArea, 'id' | 'created_at'>>,
): Promise<CommonArea> {
  const { data, error } = await supabase
    .from('common_areas')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throw mapSupabaseError(error)
  return data as CommonArea
}

// ---------------------------------------------------------------------------
// VALIDATE RESERVATION CONSTRAINTS
//
// Precargar en una sola query las reservaciones activas del Ã¡rea
// (para checks de lÃ­mites diario/semanal/mensual/EXCLUSIVE).
// getOccupancy usa la RPC del servidor para el check SHARED_CAPPED.
// ---------------------------------------------------------------------------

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
  const startDate = new Date(startDatetime)
  const endDate = new Date(endDatetime)
  const startTime = startDate.getTime()
  const endTime = endDate.getTime()

  // Cargar en paralelo:
  // - reservaciones activas del Ã¡rea (para checks de lÃ­mites y EXCLUSIVE)
  // - bloqueos del Ã¡rea (para check de mantenimiento)
  const [{ data: areaReservations, error: resError }, { data: areaBlocks, error: blockError }] =
    await Promise.all([
      supabase
        .from('reservations')
        .select('id, unit_id, start_datetime, end_datetime, attendees, status')
        .eq('area_id', area.id)
        .in('status', ['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT']),
      supabase
        .from('area_blocks')
        .select('area_id, start_datetime, end_datetime')
        .eq('area_id', area.id),
    ])

  if (resError) throw mapSupabaseError(resError)
  if (blockError) throw mapSupabaseError(blockError)

  const reservations = areaReservations ?? []
  const blocks = areaBlocks ?? []

  // 0. Solapamiento con AreaBlock (R-05)
  const blockConflict = blocks.some((b) => {
    const bStart = new Date(b.start_datetime).getTime()
    const bEnd = new Date(b.end_datetime).getTime()
    return startTime < bEnd && endTime > bStart
  })
  if (blockConflict) {
    return { type: 'conflict', message: 'El horario seleccionado estÃ¡ bloqueado por mantenimiento.' }
  }

  // 1. Capacidad en modo SHARED_CAPPED â€” usa RPC del servidor
  if (area.concurrent_mode === 'SHARED_CAPPED') {
    const occupancy = await getOccupancy(area.id, startDatetime, endDatetime)
    if (occupancy + attendees > area.capacity) {
      return {
        type: 'capacity',
        message: `Cupo insuficiente. Espacio disponible: ${area.capacity - occupancy} personas.`,
      }
    }
  }

  // 2. Conflicto de horario en modo EXCLUSIVE (incluye cleanup_time)
  if (area.concurrent_mode === 'EXCLUSIVE') {
    const cleanupMs = area.cleanup_time_minutes * 60_000
    const conflict = reservations.some((r) => {
      const rStart = new Date(r.start_datetime).getTime()
      const rEnd = new Date(r.end_datetime).getTime() + cleanupMs
      return startTime < rEnd && endTime + cleanupMs > rStart
    })
    if (conflict) {
      return { type: 'conflict', message: 'El horario se solapa con otra reserva o tiempo de limpieza.' }
    }
  }

  // 3. LÃ­mite de horas consecutivas
  const durationHours = (endTime - startTime) / 3_600_000
  if (durationHours > area.max_consecutive_hours) {
    return {
      type: 'consecutive_hours',
      message: `MÃ¡ximo ${area.max_consecutive_hours} horas consecutivas permitidas.`,
    }
  }

  // Filtrar solo las reservaciones de esta unidad para los checks de lÃ­mites
  const unitReservations = reservations.filter((r) => r.unit_id === unitId)

  // 4. Reservas por dÃ­a
  const sameDay = unitReservations.filter((r) => {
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
      message: `LÃ­mite de ${area.max_reservations_per_unit_daily} reserva(s) por dÃ­a alcanzado.`,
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

  const sameWeek = unitReservations.filter((r) => {
    const rDate = new Date(r.start_datetime)
    return (
      rDate.getFullYear() === startDate.getFullYear() &&
      getISOWeek(rDate) === getISOWeek(startDate)
    )
  })
  if (sameWeek.length >= area.max_reservations_per_unit_weekly) {
    return {
      type: 'weekly_limit',
      message: `LÃ­mite de ${area.max_reservations_per_unit_weekly} reserva(s) por semana alcanzado.`,
    }
  }

  // 6. Reservas por mes
  const sameMonth = unitReservations.filter((r) => {
    const rDate = new Date(r.start_datetime)
    return (
      rDate.getFullYear() === startDate.getFullYear() &&
      rDate.getMonth() === startDate.getMonth()
    )
  })
  if (sameMonth.length >= area.max_reservations_per_unit_monthly) {
    return {
      type: 'monthly_limit',
      message: `LÃ­mite de ${area.max_reservations_per_unit_monthly} reserva(s) por mes alcanzado.`,
    }
  }

  return null
}

