import { useState, useEffect, useCallback } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Reservation, CommonArea } from '@/domain/types/mock-database.types'
import type { SafeUser } from '@/services/auth.service'
import { getReservations, getCommonAreas, approveReservation, rejectReservation } from '@/services/reservations.service'
import { getUsers } from '@/services/core.service'
import { useAuthStore } from '@/stores/auth-store'
import ReservationStatusBadge from '@/components/ui/reservation-status-badge'
import Modal from '@/components/ui/modal'

type FilterStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'ALL'

const filterLabels: Record<FilterStatus, string> = {
  PENDING_APPROVAL: 'Pendientes',
  APPROVED: 'Aprobadas',
  REJECTED: 'Rechazadas',
  ALL: 'Todas',
}

export default function ReservationQueuePage() {
  const adminId = useAuthStore((s) => s.userId)!

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [areas, setAreas] = useState<CommonArea[]>([])
  const [users, setUsers] = useState<SafeUser[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterStatus>('PENDING_APPROVAL')
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Reservation | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [r, a, u] = await Promise.all([getReservations(), getCommonAreas(), getUsers()])
    setReservations(r.sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime()))
    setAreas(a)
    setUsers(u)
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  const getAreaName = (id: string) => areas.find((a) => a.id === id)?.name ?? id
  const getUserName = (id: string) => users.find((u) => u.id === id)?.name ?? id

  async function handleApprove(id: string) {
    setActionLoading(id)
    await approveReservation(id, adminId)
    setActionLoading(null)
    void load()
  }

  async function handleReject() {
    if (!rejectTarget) return
    if (!rejectReason.trim()) { setRejectError('El motivo de rechazo es obligatorio'); return }
    setActionLoading(rejectTarget.id)
    await rejectReservation(rejectTarget.id, rejectReason.trim())
    setActionLoading(null)
    setRejectTarget(null)
    setRejectReason('')
    void load()
  }

  const pending = reservations.filter((r) => r.status === 'PENDING_APPROVAL')
  const displayed = filter === 'ALL' ? reservations : reservations.filter((r) => r.status === filter)

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-800">Gestión de Reservas</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          {pending.length > 0
            ? `${pending.length} solicitud(es) pendiente(s) de aprobación`
            : 'No hay solicitudes pendientes'}
        </p>
      </div>

      {/* Filtros */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit mb-6 flex-wrap">
        {(Object.keys(filterLabels) as FilterStatus[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
              filter === f ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {filterLabels[f]}
            {f === 'PENDING_APPROVAL' && pending.length > 0 && (
              <span className="bg-amber-500 text-white text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {pending.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />)}</div>
      ) : displayed.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">No hay reservas en esta categoría</p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayed.map((r) => {
            const start = new Date(r.start_datetime)
            const end = new Date(r.end_datetime)
            return (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-medium text-slate-800">{getAreaName(r.area_id)}</p>
                      <ReservationStatusBadge status={r.status} />
                    </div>
                    <p className="text-sm text-slate-600">
                      {getUserName(r.user_id)}
                    </p>
                    <p className="text-sm text-slate-500 capitalize mt-0.5">
                      {format(start, "EEEE d 'de' MMMM yyyy", { locale: es })}
                      {' · '}{format(start, 'HH:mm')} – {format(end, 'HH:mm')}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Solicitada: {format(new Date(r.requested_at), "d MMM yyyy 'a las' HH:mm", { locale: es })}
                    </p>
                    {r.rejected_reason && (
                      <p className="text-xs text-red-500 mt-1 bg-red-50 px-2 py-1 rounded">
                        Motivo rechazo: {r.rejected_reason}
                      </p>
                    )}
                  </div>

                  {r.status === 'PENDING_APPROVAL' && (
                    <div className="shrink-0 flex flex-col gap-2">
                      <button
                        onClick={() => void handleApprove(r.id)}
                        disabled={actionLoading === r.id}
                        className="px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
                      >
                        {actionLoading === r.id ? '...' : 'Aprobar'}
                      </button>
                      <button
                        onClick={() => { setRejectTarget(r); setRejectReason(''); setRejectError('') }}
                        disabled={actionLoading === r.id}
                        className="px-3 py-1.5 border border-red-200 text-red-500 text-xs font-medium rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors"
                      >
                        Rechazar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={rejectTarget !== null}
        title="Rechazar solicitud"
        onClose={() => { setRejectTarget(null); setRejectReason(''); setRejectError('') }}
      >
        {rejectTarget && (
          <div className="space-y-4">
            <div className="bg-slate-50 rounded-lg p-3 text-sm">
              <p className="font-medium text-slate-700">{getAreaName(rejectTarget.area_id)}</p>
              <p className="text-slate-500">{getUserName(rejectTarget.user_id)}</p>
              <p className="text-slate-400 text-xs mt-0.5 capitalize">
                {format(new Date(rejectTarget.start_datetime), "d 'de' MMMM · HH:mm", { locale: es })} –{' '}
                {format(new Date(rejectTarget.end_datetime), 'HH:mm')}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Motivo del rechazo *
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explica por qué se rechaza la solicitud..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
              />
              {rejectError && <p className="text-red-500 text-xs mt-1">{rejectError}</p>}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => { setRejectTarget(null); setRejectReason('') }}
                className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                onClick={() => void handleReject()}
                disabled={actionLoading !== null}
                className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? 'Rechazando...' : 'Confirmar rechazo'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
