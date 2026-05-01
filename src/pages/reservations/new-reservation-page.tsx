import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameDay, isBefore, addHours } from 'date-fns'
import { es } from 'date-fns/locale'
import type { CommonArea, Reservation, AreaBlock, Ownership, FieldDefinition } from '@/domain/types/mock-database.types'
import { getCommonAreas, getReservations, getAreaBlocks, createReservation, getOccupancy, validateReservationConstraints } from '@/services/reservations.service'
import { getOwnerships, getUnits } from '@/services/core.service'
import { useAuthStore } from '@/stores/auth-store'

const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const
type DayKey = typeof DAY_KEYS[number]

function isDayOpen(area: CommonArea, date: Date): boolean {
  const key = DAY_KEYS[getDay(date)] as DayKey
  return area.operating_hours[key] !== 'CLOSED'
}

function isDayBlocked(blocks: AreaBlock[], areaId: string, date: Date): boolean {
  return blocks
    .filter((b) => b.area_id === areaId)
    .some((b) => {
      const start = new Date(b.start_datetime)
      const end = new Date(b.end_datetime)
      return date >= start && date <= end
    })
}

function hasConflict(
  reservations: Reservation[],
  areaId: string,
  startIso: string,
  endIso: string,
  cleanupMinutes: number,
): boolean {
  const start = new Date(startIso).getTime()
  const end = new Date(endIso).getTime() + cleanupMinutes * 60_000
  return reservations
    .filter((r) => r.area_id === areaId && ['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT'].includes(r.status))
    .some((r) => {
      const rStart = new Date(r.start_datetime).getTime()
      const rEnd = new Date(r.end_datetime).getTime() + cleanupMinutes * 60_000
      return start < rEnd && end > rStart
    })
}

function getHours(area: CommonArea, date: Date): { open: string; close: string } | null {
  const key = DAY_KEYS[getDay(date)] as DayKey
  const val = area.operating_hours[key]
  return val === 'CLOSED' ? null : val
}

function generateTimeSlots(openTime: string, closeTime: string, date?: Date): string[] {
  const slots: string[] = []
  const [openHour, openMin] = openTime.split(':').map(Number)
  const [closeHour, closeMin] = closeTime.split(':').map(Number)

  const now = new Date()
  const isToday = date && date.toDateString() === now.toDateString()

  let current = new Date()
  current.setHours(openHour, openMin, 0)

  const closeDate = new Date()
  closeDate.setHours(closeHour, closeMin, 0)

  while (current < closeDate) {
    const slotTime = format(current, 'HH:mm')

    // Si es hoy, solo incluir slots futuros (+ 1 hora desde ahora)
    if (isToday) {
      const slotDate = new Date(date!)
      const [slotHour, slotMin] = slotTime.split(':').map(Number)
      slotDate.setHours(slotHour, slotMin, 0)

      if (slotDate > addHours(now, 1)) {
        slots.push(slotTime)
      }
    } else {
      slots.push(slotTime)
    }

    current.setMinutes(current.getMinutes() + 30)
  }
  return slots
}

function getReservedSlots(
  reservations: Reservation[],
  areaId: string,
  date: Date,
  cleanupMinutes: number,
): Array<{ start: string; end: string }> {
  const dateStr = format(date, 'yyyy-MM-dd')
  return reservations
    .filter(
      (r) => r.area_id === areaId &&
      (r.status === 'APPROVED' || r.status === 'PENDING_APPROVAL') &&
      format(new Date(r.start_datetime), 'yyyy-MM-dd') === dateStr,
    )
    .map((r) => {
      const start = new Date(r.start_datetime)
      const end = new Date(r.end_datetime)
      end.setMinutes(end.getMinutes() + cleanupMinutes)
      return {
        start: format(start, 'HH:mm'),
        end: format(end, 'HH:mm'),
      }
    })
}

function isSlotOccupied(time: string, reservedSlots: Array<{ start: string; end: string }>): boolean {
  return reservedSlots.some((slot) => time >= slot.start && time < slot.end)
}

export default function NewReservationPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId)!

  const [areas, setAreas] = useState<CommonArea[]>([])
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [blocks, setBlocks] = useState<AreaBlock[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedAreaId, setSelectedAreaId] = useState(params.get('area') ?? '')
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [showTimePanel, setShowTimePanel] = useState(false)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [attendees, setAttendees] = useState(1)
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [slotOccupancies, setSlotOccupancies] = useState<Record<string, number>>({})

  const load = useCallback(async () => {
    setLoading(true)
    const [a, r, b, ownerships] = await Promise.all([
      getCommonAreas(), getReservations(), getAreaBlocks(), getOwnerships(),
    ])
    setAreas(a.filter((x) => x.status === 'ACTIVE'))
    setReservations(r)
    setBlocks(b)
    const hasActiveOwnership = ownerships.some((o) => o.user_id === userId && o.status === 'ACTIVE')
    if (!hasActiveOwnership) {
      alert('No tienes unidades asignadas. Contacta con la administración.')
    }
    setLoading(false)
  }, [userId])

  useEffect(() => { void load() }, [load])

  const area = areas.find((a) => a.id === selectedAreaId)
  const monthDays = area
    ? eachDayOfInterval({ start: startOfMonth(currentMonth), end: endOfMonth(currentMonth) })
    : []
  const firstDayOfWeek = monthDays.length > 0 ? getDay(monthDays[0]) : 0

  function isDaySelectable(day: Date): boolean {
    if (!area) return false
    if (isBefore(day, addHours(new Date(), 1))) return false
    if (!isDayOpen(area, day)) return false
    if (isDayBlocked(blocks, area.id, day)) return false
    return true
  }

  function handleDayClick(day: Date) {
    if (!isDaySelectable(day)) return
    if (selectedDate && isSameDay(day, selectedDate)) {
      setShowTimePanel(!showTimePanel)
    } else {
      setSelectedDate(day)
      setShowTimePanel(true)
      setStartTime('')
      setEndTime('')
      setAttendees(1)
      setCustomFieldValues({})
      setSlotOccupancies({})
      setError('')
    }
  }

  async function loadOccupancies(date: Date) {
    if (!area) return
    const hours = getHours(area, date)
    if (!hours) return

    const occupancies: Record<string, number> = {}
    const slots = generateTimeSlots(hours.open, hours.close, date)

    for (const slot of slots) {
      const dateStr = format(date, 'yyyy-MM-dd')
      const startIso = `${dateStr}T${slot}:00`
      const endIso = new Date(new Date(`${dateStr}T${slot}:00`).getTime() + 30 * 60_000).toISOString()
      const occ = await getOccupancy(area.id, startIso, endIso)
      occupancies[slot] = occ
    }
    setSlotOccupancies(occupancies)
  }

  async function handleSubmit() {
    setError('')
    if (!area || !selectedDate || !startTime || !endTime) {
      setError('Completa todos los campos')
      return
    }
    if (attendees < 1) { setError('Debes indicar al menos 1 asistente'); return }

    for (const field of area.custom_fields) {
      if (field.required && !customFieldValues[field.key]) {
        setError(`El campo "${field.label}" es requerido`)
        return
      }
    }

    const dateStr = format(selectedDate, 'yyyy-MM-dd')
    const startIso = `${dateStr}T${startTime}:00`
    const endIso = `${dateStr}T${endTime}:00`

    if (startTime >= endTime) { setError('La hora de fin debe ser posterior a la de inicio'); return }

    const hours = getHours(area, selectedDate)
    if (hours && (startTime < hours.open || endTime > hours.close)) {
      setError(`El horario debe estar entre ${hours.open} y ${hours.close}`)
      return
    }

    const availableSlots = hours && selectedDate ? generateTimeSlots(hours.open, hours.close, selectedDate) : []
    if (!availableSlots.includes(startTime) || !availableSlots.includes(endTime)) {
      setError('Los horarios deben coincidir con intervalos de 30 minutos.')
      return
    }

    const userOwnerships = await getOwnerships()
    const activeOwnership = userOwnerships.find((o) => o.user_id === userId && o.status === 'ACTIVE')
    if (!activeOwnership) { setError('No tienes unidades asignadas'); return }

    const constraintError = await validateReservationConstraints(area, activeOwnership.unit_id, startIso, endIso, attendees)
    if (constraintError) {
      setError(constraintError.message)
      return
    }

    void submit(startIso, endIso)
  }

  async function submit(startIso: string, endIso: string) {
    setSubmitting(true)
    try {
      const userOwnerships = await getOwnerships()
      const activeOwnership = userOwnerships.find((o) => o.user_id === userId && o.status === 'ACTIVE')
      if (activeOwnership) {
        await createReservation({
          area_id: selectedAreaId,
          unit_id: activeOwnership.unit_id,
          user_id: userId,
          start_datetime: startIso,
          end_datetime: endIso,
          attendees,
          custom_field_values: customFieldValues,
        })
        setSuccess(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la reserva')
    } finally {
      setSubmitting(false)
    }
  }

  if (success && area) {
    const isAutoApproved = area.approval_mode === 'AUTO'
    const needsDeposit = area.requires_deposit && area.deposit_required > 0
    return (
      <div className="p-6 max-w-lg">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-slate-800 mb-2">
            {isAutoApproved ? '¡Reserva aprobada!' : needsDeposit ? 'Solicitud registrada' : 'Solicitud pendiente'}
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            {isAutoApproved
              ? 'Tu reserva fue aprobada automáticamente. Puedes verla en "Mis reservas".'
              : needsDeposit
              ? `Debes consignar el depósito de $${area.deposit_required.toLocaleString('es-CO')} y confirmar el pago en "Mis reservas" para continuar.`
              : 'Tu solicitud está pendiente de aprobación. La administración te notificará.'}
          </p>
          <button onClick={() => navigate('/app/reservations')} className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
            Ver mis reservas
          </button>
        </div>
      </div>
    )
  }

  if (loading) return <div className="p-6 text-slate-400">Cargando...</div>

  const hours = area && selectedDate ? getHours(area, selectedDate) : null
  const reservedSlots = selectedDate && area ? getReservedSlots(reservations, area.id, selectedDate, area.cleanup_time_minutes) : []

  return (
    <div className="p-6 max-w-5xl">
      <button onClick={() => navigate('/app/areas')} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-5 transition-colors">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        Volver a Zonas Comunes
      </button>

      <h2 className="text-xl font-semibold text-slate-800 mb-6">Nueva reserva</h2>

      {/* Seleccionar zona */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
        <label className="block text-sm font-medium text-slate-700 mb-2">Zona a reservar *</label>
        <select
          value={selectedAreaId}
          onChange={(e) => { setSelectedAreaId(e.target.value); setSelectedDate(null); setStartTime(''); setEndTime('') }}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">Selecciona una zona</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        {area && (
          <p className="text-xs text-slate-400 mt-2">
            Aprobación: {area.approval_mode === 'AUTO' ? 'Automática' : 'Manual'}
            {' · '}Depósito: {area.requires_deposit ? `$${area.deposit_required.toLocaleString('es-CO')}` : 'No requerido'}
            {' · '}Máx: {area.max_reservations_per_unit_daily}/día · {area.max_reservations_per_unit_weekly}/sem · {area.max_reservations_per_unit_monthly}/mes
          </p>
        )}
      </div>

      {/* Calendario + Horarios */}
      {area && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendario */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                <svg className="w-4 h-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <p className="text-sm font-semibold text-slate-800 capitalize">
                {format(currentMonth, 'MMMM yyyy', { locale: es })}
              </p>
              <button onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                <svg className="w-4 h-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-3">
              {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d) => (
                <div key={d} className="text-center text-xs font-medium text-slate-400 py-1">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstDayOfWeek }).map((_, i) => <div key={`empty-${i}`} />)}
              {monthDays.map((day) => {
                const selectable = isDaySelectable(day)
                const isSelected = selectedDate ? isSameDay(day, selectedDate) : false
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => handleDayClick(day)}
                    disabled={!selectable}
                    className={`aspect-square flex items-center justify-center text-sm rounded-lg transition-colors font-medium ${
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : selectable
                        ? 'hover:bg-blue-50 text-slate-700 hover:border hover:border-blue-200'
                        : 'text-slate-300 cursor-not-allowed'
                    }`}
                  >
                    {format(day, 'd')}
                  </button>
                )
              })}
            </div>

            {selectedDate && hours && (
              <p className="text-xs text-blue-600 mt-4 font-medium">
                {format(selectedDate, "EEEE d 'de' MMMM", { locale: es })}
                {' · '}Disponible: {hours.open} - {hours.close}
              </p>
            )}
          </div>

          {/* Panel de horarios */}
          {selectedDate && hours && showTimePanel && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-semibold text-slate-800">Selecciona horario</p>
                <button
                  onClick={() => setShowTimePanel(false)}
                  className="text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-1 mb-4 max-h-80 overflow-y-auto">
                {generateTimeSlots(hours.open, hours.close, selectedDate).map((slot) => {
                  const occupied = area.concurrent_mode === 'EXCLUSIVE' && isSlotOccupied(slot, reservedSlots)
                  const occupancy = slotOccupancies[slot] || 0
                  const isFull = area.concurrent_mode === 'SHARED_CAPPED' && occupancy >= area.capacity
                  const isStart = slot === startTime
                  const isEnd = slot === endTime
                  const isInRange = startTime && endTime && slot >= startTime && slot < endTime
                  const canSelect = !occupied && !isFull

                  return (
                    <button
                      key={slot}
                      onClick={() => {
                        if (!canSelect) return
                        if (!startTime) {
                          setStartTime(slot)
                          setEndTime('')
                        } else if (!endTime) {
                          if (slot <= startTime) {
                            setStartTime(slot)
                            setEndTime('')
                          } else {
                            setEndTime(slot)
                          }
                        } else {
                          setStartTime(slot)
                          setEndTime('')
                        }
                        setError('')
                      }}
                      disabled={!canSelect}
                      className={`w-full px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                        occupied || isFull
                          ? 'bg-red-100 text-red-600 cursor-not-allowed'
                          : isStart || isEnd
                          ? 'bg-blue-600 text-white'
                          : isInRange
                          ? 'bg-blue-100 text-blue-700'
                          : area.concurrent_mode === 'EXCLUSIVE'
                          ? 'bg-green-50 text-green-700 hover:bg-green-100 cursor-pointer'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer'
                      }`}
                    >
                      <div className="flex justify-between">
                        <span>{slot}</span>
                        {area.concurrent_mode !== 'EXCLUSIVE' && occupancy > 0 && (
                          <span className="text-xs">
                            {occupancy}/{area.capacity}
                          </span>
                        )}
                      </div>
                      {occupied && 'Ocupado'}
                      {isFull && 'Cupo lleno'}
                    </button>
                  )
                })}
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-3">
                <p className="text-xs text-slate-600">
                  {startTime && endTime
                    ? `Seleccionado: ${startTime} → ${endTime}`
                    : startTime
                    ? `Inicio: ${startTime} (selecciona fin)`
                    : 'Haz clic en una hora para comenzar'}
                </p>

                {area.concurrent_mode !== 'EXCLUSIVE' && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">Número de asistentes *</label>
                    <input
                      type="number"
                      min="1"
                      max="99"
                      value={attendees}
                      onChange={(e) => setAttendees(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                {area.custom_fields.length > 0 && (
                  <div className="pt-2 border-t border-slate-200">
                    <p className="text-xs font-medium text-slate-700 mb-2">Información adicional</p>
                    <div className="space-y-2">
                      {area.custom_fields.map((field) => (
                        <div key={field.key}>
                          <label className="text-xs font-medium text-slate-700 block mb-1">
                            {field.label}
                            {field.required && ' *'}
                          </label>
                          {field.type === 'text' && (
                            <input
                              type="text"
                              placeholder={field.placeholder}
                              value={customFieldValues[field.key] || ''}
                              onChange={(e) => setCustomFieldValues({ ...customFieldValues, [field.key]: e.target.value })}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          )}
                          {field.type === 'number' && (
                            <input
                              type="number"
                              placeholder={field.placeholder}
                              value={customFieldValues[field.key] || ''}
                              onChange={(e) => setCustomFieldValues({ ...customFieldValues, [field.key]: e.target.value })}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          )}
                          {field.type === 'select' && (
                            <select
                              value={customFieldValues[field.key] || ''}
                              onChange={(e) => setCustomFieldValues({ ...customFieldValues, [field.key]: e.target.value })}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            >
                              <option value="">Selecciona una opción</option>
                              {field.options?.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          )}
                          {field.type === 'boolean' && (
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={customFieldValues[field.key] === 'true'}
                                onChange={(e) => setCustomFieldValues({ ...customFieldValues, [field.key]: e.target.checked ? 'true' : 'false' })}
                                className="w-4 h-4 rounded"
                              />
                              <span className="text-xs text-slate-700">{field.label}</span>
                            </label>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {area.cleanup_time_minutes > 0 && (
                <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-slate-200">
                  ⏱ {area.cleanup_time_minutes} min de limpieza después
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-red-500 text-sm bg-red-50 px-4 py-3 rounded-lg mt-6">{error}</p>}

      <button
        onClick={handleSubmit}
        disabled={submitting || !selectedAreaId || !selectedDate || !startTime || !endTime || !attendees}
        className="w-full py-3 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors mt-6"
      >
        {submitting ? 'Creando reserva...' : 'Confirmar solicitud'}
      </button>
    </div>
  )
}
