import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Reservation, CommonArea } from '@/domain/types/mock-database.types'
import type { SafeUser } from '@/services/auth.service'
import { getReservations, getCommonAreas, approveReservation, rejectReservation, cancelReservation, confirmDeposit } from '@/services/reservations.service'
import { getUsers } from '@/services/core.service'
import { useAuthStore } from '@/stores/auth-store'
import { db } from '@/mocks/mock-local-repository'
import ReservationStatusBadge from '@/components/ui/reservation-status-badge'
import Modal from '@/components/ui/modal'

export default function ReservationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { userId } = useAuthStore()
  const { users: dbUsers } = db.snapshot()
  const currentUser = dbUsers.find((u) => u.id === userId)
  const isAdmin = currentUser?.role === 'ADMIN'

  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [area, setArea] = useState<CommonArea | null>(null)
  const [users, setUsers] = useState<SafeUser[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [reservations, areas, allUsers] = await Promise.all([getReservations(), getCommonAreas(), getUsers()])
    const found = reservations.find((r) => r.id === id) ?? null
    setReservation(found)
    if (found) setArea(areas.find((a) => a.id === found.area_id) ?? null)
    setUsers(allUsers)
    setLoading(false)
  }, [id])

  useEffect(() => { void load() }, [load])

  if (loading) return <div className="text-slate-400 py-8">Cargando...</div>
  if (!reservation) return (
    <div className="text-center py-16 text-slate-400">
      <p>Reserva no encontrada</p>
      <button onClick={() => navigate(-1)} className="mt-3 text-blue-600 text-sm hover:underline">Volver</button>
    </div>
  )

  const backPath = isAdmin ? '/app/admin/reservations' : '/app/reservations'
  const getUserName = (uid: string) => users.find((u) => u.id === uid)?.name ?? uid

  const start = new Date(reservation.start_datetime)
  const end = new Date(reservation.end_datetime)
  const durationMs = end.getTime() - start.getTime()
  const durationH = Math.round(durationMs / (3_600_000) * 10) / 10

  const canCancel = !isAdmin &&
    ['APPROVED', 'PENDING_APPROVAL', 'PENDING_DEPOSIT'].includes(reservation.status) &&
    start.getTime() - Date.now() > 24 * 3_600_000

  async function handleApprove() {
    if (!userId) return
    setActionLoading(true)
    await approveReservation(reservation!.id, userId)
    void load()
    setActionLoading(false)
  }

  async function handleReject() {
    if (!rejectReason.trim()) { setRejectError('El motivo de rechazo es obligatorio'); return }
    setActionLoading(true)
    await rejectReservation(reservation!.id, rejectReason.trim())
    setRejectOpen(false); setRejectReason('')
    void load()
    setActionLoading(false)
  }

  async function handleCancel() {
    setError('')
    setActionLoading(true)
    try {
      await cancelReservation(reservation!.id)
      void load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cancelar')
    }
    setActionLoading(false)
  }

  async function handleConfirmDeposit() {
    setActionLoading(true)
    await confirmDeposit(reservation!.id)
    void load()
    setActionLoading(false)
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => navigate(backPath)} className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-500 shrink-0">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="min-w-0">
            <p className="font-mono text-xs text-slate-400">{reservation.id}</p>
            <h2 className="text-xl font-semibold text-slate-800 truncate">{area?.name ?? reservation.area_id}</h2>
          </div>
        </div>
        <div className="shrink-0 mt-1">
          <ReservationStatusBadge status={reservation.status} />
        </div>
      </div>

      {/* Info grid */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Área</p>
            <p className="text-sm font-medium text-slate-800">{area?.name ?? reservation.area_id}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Fecha</p>
            <p className="text-sm text-slate-700 capitalize">{format(start, "d 'de' MMMM yyyy", { locale: es })}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Horario</p>
            <p className="text-sm text-slate-700">{format(start, 'HH:mm')} – {format(end, 'HH:mm')}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Duración</p>
            <p className="text-sm text-slate-700">{durationH}h</p>
          </div>
          {reservation.attendees > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Asistentes</p>
              <p className="text-sm text-slate-700">{reservation.attendees}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Solicitante</p>
            <p className="text-sm text-slate-700">{getUserName(reservation.user_id)}</p>
          </div>
          {isAdmin && (
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Unidad</p>
              <p className="text-sm font-mono text-slate-700">{reservation.unit_id}</p>
            </div>
          )}
          {area && (
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Aprobación</p>
              <p className="text-sm text-slate-700">{area.approval_mode === 'AUTO' ? 'Automática' : 'Manual'}</p>
            </div>
          )}
          {area?.requires_deposit && (
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Depósito</p>
              <p className="text-sm text-slate-700">${area.deposit_required.toLocaleString('es-CO')}</p>
            </div>
          )}
        </div>

        {/* Custom field values */}
        {reservation.custom_field_values && Object.keys(reservation.custom_field_values).length > 0 && (
          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Campos adicionales</p>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(reservation.custom_field_values).map(([key, val]) => (
                <div key={key}>
                  <p className="text-xs text-slate-500 mb-0.5">{key}</p>
                  <p className="text-sm text-slate-700">{String(val)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Rejection reason */}
        {reservation.rejected_reason && (
          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-red-400 uppercase tracking-wide mb-1">Motivo de rechazo</p>
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{reservation.rejected_reason}</p>
          </div>
        )}

        <div className="border-t border-slate-100 pt-4 text-xs text-slate-400">
          Solicitado el {format(new Date(reservation.requested_at), "d 'de' MMMM yyyy 'a las' HH:mm", { locale: es })}
        </div>
      </div>

      {/* Admin actions */}
      {isAdmin && reservation.status === 'PENDING_APPROVAL' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex gap-3">
          <button
            onClick={() => void handleApprove()}
            disabled={actionLoading}
            className="flex-1 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            Aprobar reserva
          </button>
          <button
            onClick={() => { setRejectOpen(true); setRejectReason(''); setRejectError('') }}
            disabled={actionLoading}
            className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            Rechazar
          </button>
        </div>
      )}

      {/* Owner: confirm deposit */}
      {!isAdmin && reservation.status === 'PENDING_DEPOSIT' && area && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
          <p className="text-sm text-amber-800 font-medium">
            Depósito pendiente: ${area.deposit_required.toLocaleString('es-CO')}
          </p>
          <p className="text-xs text-amber-700">Realiza la consignación y confirma aquí para activar tu reserva.</p>
          <button
            onClick={() => void handleConfirmDeposit()}
            disabled={actionLoading}
            className="w-full py-2 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors"
          >
            Confirmar pago de depósito
          </button>
        </div>
      )}

      {/* Owner: cancel */}
      {canCancel && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          {error && <p className="text-red-500 text-sm mb-3 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <button
            onClick={() => void handleCancel()}
            disabled={actionLoading}
            className="w-full py-2 border border-red-300 text-red-600 text-sm font-medium rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors"
          >
            Cancelar reserva
          </button>
        </div>
      )}

      {/* Reject modal */}
      <Modal open={rejectOpen} title="Rechazar reserva" onClose={() => setRejectOpen(false)}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Motivo del rechazo *</label>
            <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explica por qué se rechaza la solicitud..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
            {rejectError && <p className="text-red-500 text-xs mt-1">{rejectError}</p>}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setRejectOpen(false)}
              className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50">
              Cancelar
            </button>
            <button onClick={() => void handleReject()} disabled={actionLoading}
              className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50">
              Confirmar rechazo
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
