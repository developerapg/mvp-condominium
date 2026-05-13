import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameDay } from 'date-fns'
import { es } from 'date-fns/locale'
import type { CommonArea, Reservation, AreaBlock, FieldDefinition } from '@/domain/types/domain.types'
import { getCommonAreas, getReservations, getAreaBlocks, createReservation, getOccupancy, validateReservationConstraints } from '@/services/reservations.service'
import { getOwnerships } from '@/services/core.service'
import { useAuthStore } from '@/stores/auth-store'

import PageSkeleton from '@/components/ui/page-skeleton'

const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const
type DayKey = typeof DAY_KEYS[number]

function isDayOpen(area: CommonArea, date: Date): boolean {
  const key = DAY_KEYS[getDay(date)] as DayKey
  return area.operating_hours[key] !== 'CLOSED'
}

function isDayFullyBlocked(blocks: AreaBlock[], area: CommonArea, date: Date): boolean {
  const key = DAY_KEYS[getDay(date)] as DayKey
  const hours = area.operating_hours[key]
  if (hours === 'CLOSED') return false
  const dateStr = format(date, 'yyyy-MM-dd')
  const dayOpen = new Date(`${dateStr}T${hours.open}:00`).getTime()
  const dayClose = new Date(`${dateStr}T${hours.close}:00`).getTime()
  // Day is fully blocked only if one or more blocks together cover [open, close] entirely.
  // Simple check: a single block that starts <= open AND ends >= close.
  return blocks
    .filter((b) => b.area_id === area.id)
    .some((b) => {
      const bStart = new Date(b.start_datetime).getTime()
      const bEnd = new Date(b.end_datetime).getTime()
      return bStart <= dayOpen && bEnd >= dayClose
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
  let current = new Date(); current.setHours(openHour, openMin, 0)
  const closeDate = new Date(); closeDate.setHours(closeHour, closeMin, 0)
  // Earliest selectable slot for today: next 30-min boundary after now
  const earliest = new Date(now.getTime() + 30 * 60_000)
  while (current < closeDate) {
    const slotTime = format(current, 'HH:mm')
    if (date && date.toDateString() === now.toDateString()) {
      const slotDate = new Date(date)
      const [h, m] = slotTime.split(':').map(Number)
      slotDate.setHours(h, m, 0)
      if (slotDate >= earliest) slots.push(slotTime)
    } else {
      slots.push(slotTime)
    }
    current.setMinutes(current.getMinutes() + 30)
  }
  return slots
}

function getReservedSlots(reservations: Reservation[], areaId: string, date: Date, cleanupMinutes: number) {
  const dateStr = format(date, 'yyyy-MM-dd')
  return reservations
    .filter((r) => r.area_id === areaId && ['APPROVED', 'PENDING_APPROVAL'].includes(r.status) && format(new Date(r.start_datetime), 'yyyy-MM-dd') === dateStr)
    .map((r) => {
      const end = new Date(r.end_datetime)
      end.setMinutes(end.getMinutes() + cleanupMinutes)
      return { start: format(new Date(r.start_datetime), 'HH:mm'), end: format(end, 'HH:mm') }
    })
}

function isSlotOccupied(time: string, reserved: { start: string; end: string }[]): boolean {
  return reserved.some((s) => time >= s.start && time < s.end)
}

function isSlotBlocked(slot: string, blocks: AreaBlock[], areaId: string, date: Date): boolean {
  const dateStr = format(date, 'yyyy-MM-dd')
  const slotStart = new Date(`${dateStr}T${slot}:00`)
  const slotEnd = new Date(slotStart.getTime() + 30 * 60_000)
  return blocks
    .filter((b) => b.area_id === areaId)
    .some((b) => {
      const blockStart = new Date(b.start_datetime)
      const blockEnd = new Date(b.end_datetime)
      // slot overlaps block if slot starts before block ends AND slot ends after block starts
      return slotStart < blockEnd && slotEnd > blockStart
    })
}

function CustomFieldInput({ field, value, onChange }: { field: FieldDefinition; value: string; onChange: (v: string) => void }) {
  const base = "w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
  if (field.type === 'text') return <input type="text" placeholder={field.placeholder} value={value} onChange={(e) => onChange(e.target.value)} className={base} />
  if (field.type === 'number') return <input type="number" placeholder={field.placeholder} value={value} onChange={(e) => onChange(e.target.value)} className={base} />
  if (field.type === 'select') return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={`${base} bg-white`}>
      <option value="">Selecciona...</option>
      {field.options?.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
    </select>
  )
  if (field.type === 'boolean') return (
    <label className="flex items-center gap-2 cursor-pointer">
      <input type="checkbox" checked={value === 'true'} onChange={(e) => onChange(e.target.checked ? 'true' : 'false')} className="w-4 h-4 rounded text-blue-600" />
      <span className="text-sm text-slate-700">{field.label}</span>
    </label>
  )
  return null
}

export default function NewReservationPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id)!

  const [areas, setAreas] = useState<CommonArea[]>([])
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [blocks, setBlocks] = useState<AreaBlock[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedAreaId] = useState(params.get('area') ?? '')
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const datePickerRef = useRef<HTMLDivElement>(null)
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
    const [a, r, b, ownerships] = await Promise.all([getCommonAreas(), getReservations(), getAreaBlocks(), getOwnerships()])
    setAreas(a.filter((x) => x.status === 'ACTIVE'))
    setReservations(r); setBlocks(b)
    if (!ownerships.some((o) => o.user_id === userId && o.status === 'ACTIVE')) {
      alert('No tienes unidades asignadas. Contacta con la administración.')
    }
    setLoading(false)
  }, [userId])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setShowDatePicker(false)
      }
    }
    if (showDatePicker) document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [showDatePicker])

  const area = areas.find((a) => a.id === selectedAreaId)

  useEffect(() => {
    if (!loading && !area) navigate('/app/areas')
  }, [loading, area, navigate])

  const monthDays = area ? eachDayOfInterval({ start: startOfMonth(currentMonth), end: endOfMonth(currentMonth) }) : []
  const firstDayOfWeek = monthDays.length > 0 ? getDay(monthDays[0]) : 0

  // Item 5: compare only date part — today is always selectable; slots filter future times
  function isDaySelectable(day: Date): boolean {
    if (!area) return false
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const dayStart = new Date(day); dayStart.setHours(0, 0, 0, 0)
    if (dayStart < today) return false
    if (!isDayOpen(area, day)) return false
    if (isDayFullyBlocked(blocks, area, day)) return false
    return true
  }

  function handleDayClick(day: Date) {
    if (!isDaySelectable(day)) return
    setSelectedDate(day)
    setShowDatePicker(false)
    setStartTime(''); setEndTime(''); setAttendees(1); setCustomFieldValues({}); setSlotOccupancies({}); setError('')
    void loadOccupancies(day)
  }

  async function loadOccupancies(date: Date) {
    if (!area) return
    const h = getHours(area, date)
    if (!h) return
    const occ: Record<string, number> = {}
    for (const slot of generateTimeSlots(h.open, h.close, date)) {
      const dateStr = format(date, 'yyyy-MM-dd')
      const startIso = `${dateStr}T${slot}:00`
      const endIso = new Date(new Date(`${dateStr}T${slot}:00`).getTime() + 30 * 60_000).toISOString()
      occ[slot] = await getOccupancy(area.id, startIso, endIso)
    }
    setSlotOccupancies(occ)
  }

  async function handleSubmit() {
    setError('')
    if (!area || !selectedDate || !startTime || !endTime) { setError('Completa todos los campos'); return }
    if (startTime >= endTime) { setError('La hora de fin debe ser posterior al inicio'); return }
    for (const field of area.custom_fields) {
      if (field.required && !customFieldValues[field.key]) { setError(`"${field.label}" es requerido`); return }
    }
    const dateStr = format(selectedDate, 'yyyy-MM-dd')
    const startIso = `${dateStr}T${startTime}:00`
    const endIso = `${dateStr}T${endTime}:00`
    const h = getHours(area, selectedDate)
    if (h && (startTime < h.open || endTime > h.close)) { setError(`Horario fuera del rango ${h.open}–${h.close}`); return }
    const userOwnerships = await getOwnerships()
    const activeOwnership = userOwnerships.find((o) => o.user_id === userId && o.status === 'ACTIVE')
    if (!activeOwnership) { setError('No tienes unidades asignadas'); return }
    const constraintError = await validateReservationConstraints(area, activeOwnership.unit_id, startIso, endIso, attendees)
    if (constraintError) { setError(constraintError.message); return }
    setSubmitting(true)
    try {
      await createReservation({ area_id: selectedAreaId, unit_id: activeOwnership.unit_id, user_id: userId, start_datetime: startIso, end_datetime: endIso, attendees, custom_field_values: customFieldValues })
      setSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la reserva')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <PageSkeleton rows={3} variant="cards" />
  if (!area) return null

  if (success) {
    const isAuto = area.approval_mode === 'AUTO'
    const needsDeposit = area.requires_deposit && area.deposit_required > 0
    return (
      <div className="max-w-lg mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-slate-800 mb-2">
            {isAuto ? '¡Reserva aprobada!' : needsDeposit ? 'Solicitud registrada' : 'Solicitud pendiente'}
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            {isAuto ? 'Tu reserva fue aprobada automáticamente.'
              : needsDeposit ? `Consigna el depósito de $${area.deposit_required.toLocaleString('es-CO')} y confírmalo en "Mis reservas".`
              : 'La administración revisará tu solicitud.'}
          </p>
          <button onClick={() => navigate('/app/reservations')} className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
            Ver mis reservas
          </button>
        </div>
      </div>
    )
  }

  const hours = area && selectedDate ? getHours(area, selectedDate) : null
  const allSlots = hours ? generateTimeSlots(hours.open, hours.close, selectedDate ?? undefined) : []
  const reservedSlots = selectedDate && area ? getReservedSlots(reservations, area.id, selectedDate, area.cleanup_time_minutes) : []

  // Shared slot chips JSX
  const slotChips = selectedDate && hours && (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
        Horarios — <span className="capitalize">{format(selectedDate, "EEEE d 'de' MMMM", { locale: es })}</span>
        <span className="font-normal normal-case ml-1 text-slate-400">({hours.open}–{hours.close})</span>
      </p>
      <p className="text-xs text-slate-400">
        {!startTime ? 'Toca una hora para el inicio' : !endTime ? (
          <span>
            <span className="font-medium text-slate-700">{startTime}</span>
            <span className="mx-1">→</span>
            <span>Toca una hora para el fin</span>
            <button
              onClick={() => { setStartTime(''); setEndTime(''); setError('') }}
              className="ml-2 text-xs text-blue-500 hover:text-blue-700 underline"
            >
              cambiar
            </button>
          </span>
        ) : (
          <span>
            <span className="font-medium text-slate-700">{startTime}</span>
            <span className="mx-1 text-slate-400">→</span>
            <span className="font-medium text-slate-700">{endTime}</span>
            <button
              onClick={() => { setStartTime(''); setEndTime(''); setError('') }}
              className="ml-2 text-xs text-blue-500 hover:text-blue-700 underline"
            >
              cambiar
            </button>
          </span>
        )}
      </p>
      <div className="flex overflow-x-auto gap-2 pb-2 -mx-1 px-1">
        {allSlots.map((slot) => {
          const blocked = selectedDate ? isSlotBlocked(slot, blocks, area.id, selectedDate) : false
          const occupied = !blocked && area.concurrent_mode === 'EXCLUSIVE' && isSlotOccupied(slot, reservedSlots)
          const occupancy = slotOccupancies[slot] || 0
          const isFull = !blocked && area.concurrent_mode === 'SHARED_CAPPED' && occupancy >= area.capacity
          // When picking end time: a candidate slot is invalid if the range [startTime, slot]
          // would cross any blocked or occupied slot in between.
          const isInvalidEnd = !endTime && startTime && slot > startTime && selectedDate
            ? allSlots.some((s) => s > startTime && s <= slot && isSlotBlocked(s, blocks, area.id, selectedDate))
            : false
          const isStart = slot === startTime
          const isEnd = slot === endTime
          const isInRange = startTime && endTime && slot > startTime && slot < endTime
          const canSelect = !blocked && !occupied && !isFull && !isInvalidEnd
          return (
            <button
              key={slot}
              onClick={() => {
                if (slot === startTime) { setStartTime(''); setEndTime(''); setError(''); return }
                if (!canSelect) return
                if (!startTime) { setStartTime(slot); setEndTime(''); setError('') }
                else if (!endTime) {
                  if (slot < startTime) { setStartTime(slot); setEndTime(''); setError('') }
                  else { setEndTime(slot); setError('') }
                }
                else { setStartTime(slot); setEndTime(''); setError('') }
              }}
              disabled={!canSelect}
              title={blocked || isInvalidEnd ? 'Bloqueado por mantenimiento' : occupied ? 'Ocupado' : isFull ? 'Sin cupo' : slot}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                blocked || isInvalidEnd ? 'bg-amber-50 text-amber-400 cursor-not-allowed'
                : occupied || isFull ? 'bg-red-50 text-red-400 cursor-not-allowed'
                : isStart || isEnd ? 'bg-blue-600 text-white'
                : isInRange ? 'bg-blue-100 text-blue-700'
                : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              {slot}
            </button>
          )
        })}
      </div>
    </div>
  )

  // Form section — visible when start + end selected
  const formSection = selectedDate && startTime && endTime && (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
      {area.concurrent_mode !== 'EXCLUSIVE' && (
        <div>
          <label className="text-xs font-medium text-slate-700 block mb-1">Asistentes *</label>
          <input type="number" min="1" max="99" value={attendees}
            onChange={(e) => setAttendees(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      )}
      {area.custom_fields.map((field) => (
        <div key={field.key}>
          <label className="text-xs font-medium text-slate-700 block mb-1">
            {field.label}{field.required && ' *'}
          </label>
          <CustomFieldInput
            field={field}
            value={customFieldValues[field.key] || ''}
            onChange={(v) => setCustomFieldValues({ ...customFieldValues, [field.key]: v })}
          />
        </div>
      ))}
      {area.cleanup_time_minutes > 0 && (
        <p className="text-xs text-slate-400">{area.cleanup_time_minutes} min de limpieza incluidos</p>
      )}
      {error && <p className="text-red-500 text-sm bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
      <button
        onClick={() => void handleSubmit()}
        disabled={submitting}
        className="w-full py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
      >
        {submitting ? 'Creando reserva...' : 'Confirmar solicitud'}
      </button>
    </div>
  )

  return (
    // Item 3: mx-auto to center; Item 2: max-w-4xl for 2-col desktop
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/app/areas')} className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-500 cursor-pointer">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <div>
          <h2 className="text-xl font-semibold text-slate-800">{area.name}</h2>
          <p className="text-sm text-slate-500">
            Aprobación: {area.approval_mode === 'AUTO' ? 'Automática' : 'Manual'}
            {area.requires_deposit && ` · Depósito: $${area.deposit_required.toLocaleString('es-CO')}`}
            {` · Máx. ${area.max_consecutive_hours}h`}
          </p>
        </div>
      </div>

      {/* Item 2: 2-column layout on desktop */}
      <div className="grid md:grid-cols-2 gap-5 items-start">
        {/* Left column: date picker */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Fecha</p>
          <div ref={datePickerRef} className="relative">
            <div
              onClick={() => setShowDatePicker((v) => !v)}
              className="w-full flex items-center gap-2 px-3 py-2.5 border border-slate-300 rounded-lg text-sm cursor-pointer hover:border-blue-400 bg-white transition-colors select-none"
            >
              <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className={selectedDate ? 'text-slate-800 font-medium capitalize' : 'text-slate-400'}>
                {selectedDate
                  ? format(selectedDate, "EEEE, d 'de' MMMM yyyy", { locale: es })
                  : 'Seleccionar fecha...'}
              </span>
              <svg className="w-4 h-4 text-slate-400 ml-auto shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>

            {showDatePicker && (
              <div className="absolute z-30 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg p-4 w-full">
                <div className="flex items-center justify-between mb-3">
                  <button onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer">
                    <svg className="w-4 h-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <p className="text-sm font-semibold text-slate-800 capitalize">
                    {format(currentMonth, 'MMMM yyyy', { locale: es })}
                  </p>
                  <button onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer">
                    <svg className="w-4 h-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-0.5 mb-1">
                  {['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'].map((d) => (
                    <div key={d} className="text-center text-xs font-medium text-slate-400 py-1">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-0.5">
                  {Array.from({ length: firstDayOfWeek }).map((_, i) => <div key={`e-${i}`} />)}
                  {monthDays.map((day) => {
                    const selectable = isDaySelectable(day)
                    const isSelected = selectedDate ? isSameDay(day, selectedDate) : false
                    return (
                      <button
                        key={day.toISOString()}
                        onClick={() => handleDayClick(day)}
                        disabled={!selectable}
                        className={`aspect-square flex items-center justify-center text-sm rounded-lg transition-colors font-medium ${
                          isSelected ? 'bg-blue-600 text-white'
                          : selectable ? 'hover:bg-blue-50 text-slate-700 cursor-pointer'
                          : 'text-slate-300 cursor-not-allowed'
                        }`}
                      >
                        {format(day, 'd')}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right column: slots + form (stacked) */}
        <div className="space-y-5">
          {slotChips}
          {formSection}
          {selectedDate && !hours && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700">
              El área no tiene horario disponible para este día.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
