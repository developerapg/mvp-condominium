import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Reservation, CommonArea } from '@/domain/types/domain.types'
import type { SafeUser } from '@/services/auth.service'
import { getReservations, getCommonAreas, approveReservation, rejectReservation } from '@/services/reservations.service'
import { getUsers } from '@/services/core.service'
import { useAuthStore } from '@/stores/auth-store'
import ReservationStatusBadge from '@/components/ui/reservation-status-badge'
import Modal from '@/components/ui/modal'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { ViewSwitcher, type ViewMode } from '@/components/ui/view-switcher'
import { useDefaultViewMode } from '@/hooks/use-default-view-mode'

type FilterStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'ALL'

const filterLabels: Record<FilterStatus, string> = {
  PENDING_APPROVAL: 'Pendientes',
  APPROVED: 'Aprobadas',
  REJECTED: 'Rechazadas',
  ALL: 'Todas',
}

const statusBorder: Record<string, string> = {
  PENDING_APPROVAL: 'border-l-amber-400',
  PENDING_DEPOSIT: 'border-l-yellow-300',
  APPROVED: 'border-l-green-400',
  REJECTED: 'border-l-red-400',
  CANCELLED: 'border-l-slate-300',
  COMPLETED: 'border-l-slate-400',
}

export default function ReservationQueuePage() {
  const adminId = useAuthStore((s) => s.user?.id)!
  const navigate = useNavigate()

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [areas, setAreas] = useState<CommonArea[]>([])
  const [users, setUsers] = useState<SafeUser[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterStatus>('PENDING_APPROVAL')
  const defaultMode = useDefaultViewMode()
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Reservation | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')
  const [actionError, setActionError] = useState('')
  const [filterQuery, setFilterQuery] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [r, a, u] = await Promise.all([getReservations(), getCommonAreas(), getUsers()])
    setReservations(r.sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime()))
    setAreas(a); setUsers(u)
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  const getAreaName = (id: string) => areas.find((a) => a.id === id)?.name ?? id
  const getUserName = (id: string) => users.find((u) => u.id === id)?.name ?? id

  async function handleApprove(id: string) {
    setActionError('')
    setActionLoading(id)
    try {
      await approveReservation(id, adminId)
      void load()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al aprobar la reserva.')
    } finally {
      setActionLoading(null)
    }
  }

  async function handleReject() {
    if (!rejectTarget) return
    if (!rejectReason.trim()) { setRejectError('El motivo de rechazo es obligatorio'); return }
    setActionError('')
    setActionLoading(rejectTarget.id)
    try {
      await rejectReservation(rejectTarget.id, rejectReason.trim())
      setRejectTarget(null); setRejectReason('')
      void load()
    } catch (err) {
      setRejectError(err instanceof Error ? err.message : 'Error al rechazar la reserva.')
    } finally {
      setActionLoading(null)
    }
  }

  const pending = reservations.filter((r) => r.status === 'PENDING_APPROVAL')
  const byStatus = filter === 'ALL' ? reservations : reservations.filter((r) => r.status === filter)
  const displayed = filterQuery
    ? byStatus.filter((r) =>
        r.id.toLowerCase().includes(filterQuery.toLowerCase()) ||
        getAreaName(r.area_id).toLowerCase().includes(filterQuery.toLowerCase()) ||
        getUserName(r.user_id).toLowerCase().includes(filterQuery.toLowerCase())
      )
    : byStatus

  const columns: ColumnDef<Reservation>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (r) => (
        <button onClick={() => navigate(`/app/admin/reservations/${r.id}`)} className="font-mono text-xs text-blue-600 hover:underline">
          {r.id}
        </button>
      ),
    },
    {
      key: 'area',
      header: 'Área',
      sortable: true,
      render: (r) => <span className="font-medium text-slate-800">{getAreaName(r.area_id)}</span>,
    },
    {
      key: 'user',
      header: 'Solicitante',
      render: (r) => <span className="text-slate-600">{getUserName(r.user_id)}</span>,
    },
    {
      key: 'start_datetime',
      header: 'Fecha',
      sortable: true,
      render: (r) => (
        <span className="text-sm text-slate-600 capitalize">
          {format(new Date(r.start_datetime), "d MMM yyyy · HH:mm", { locale: es })}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      sortable: true,
      render: (r) => <ReservationStatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: '',
      render: (r) => r.status === 'PENDING_APPROVAL' ? (
        <div className="flex items-center gap-1">
          <button
            onClick={() => void handleApprove(r.id)}
            disabled={actionLoading === r.id}
            className="p-1.5 rounded-lg text-green-600 hover:bg-green-50 disabled:opacity-40 transition-colors"
            title="Aprobar"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
          <button
            onClick={() => { setRejectTarget(r); setRejectReason(''); setRejectError('') }}
            disabled={actionLoading === r.id}
            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
            title="Rechazar"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
        </div>
      ) : null,
      className: 'w-20',
    },
  ]

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Gestión de Reservas</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {pending.length > 0
              ? `${pending.length} solicitud(es) pendiente(s) de aprobación`
              : 'No hay solicitudes pendientes'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Shared filter input */}
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Buscar..."
              className="pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg w-36 sm:w-48 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
          </div>
          <ViewSwitcher value={viewMode} onChange={setViewMode} modes={['table', 'cards']} />
        </div>
      </div>

      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit mb-6 flex-wrap">
        {(Object.keys(filterLabels) as FilterStatus[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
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

      {actionError && (
        <p className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{actionError}</p>
      )}

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />)}</div>
      ) : viewMode === 'table' ? (
        <DataTable
          data={displayed}
          columns={columns}
          rowKey={(r) => r.id}
          externalFilter
          emptyMessage="No hay reservas en esta categoría."
        />
      ) : displayed.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">No hay reservas en esta categoría</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayed.map((r) => {
            const start = new Date(r.start_datetime)
            const end = new Date(r.end_datetime)
            const borderColor = statusBorder[r.status] ?? 'border-l-slate-300'
            return (
              <div key={r.id} className={`bg-white border border-slate-200 border-l-4 ${borderColor} rounded-xl p-4 shadow-sm`}>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800 truncate">{getAreaName(r.area_id)}</p>
                    <p className="font-mono text-xs text-slate-400 mt-0.5">{r.id}</p>
                  </div>
                  {r.status === 'PENDING_APPROVAL' && (
                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      <button
                        onClick={() => void handleApprove(r.id)}
                        disabled={actionLoading === r.id}
                        className="p-1.5 rounded-lg text-green-600 hover:bg-green-50 disabled:opacity-40 transition-colors"
                        title="Aprobar"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => { setRejectTarget(r); setRejectReason(''); setRejectError('') }}
                        disabled={actionLoading === r.id}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
                        title="Rechazar"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-sm text-slate-600 mt-2">{getUserName(r.user_id)}</p>
                <p className="text-sm text-slate-500 capitalize mt-0.5">
                  {format(start, "d MMM · HH:mm", { locale: es })} – {format(end, 'HH:mm')}
                </p>
                <div className="mt-3">
                  <ReservationStatusBadge status={r.status} />
                </div>
                {r.rejected_reason && (
                  <p className="text-xs text-red-500 mt-2 bg-red-50 px-2 py-1 rounded">
                    {r.rejected_reason}
                  </p>
                )}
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Motivo del rechazo *</label>
              <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explica por qué se rechaza la solicitud..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
              {rejectError && <p className="text-red-500 text-xs mt-1">{rejectError}</p>}
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setRejectTarget(null); setRejectReason('') }}
                className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50">
                Cancelar
              </button>
              <button onClick={() => void handleReject()} disabled={actionLoading !== null}
                className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50">
                {actionLoading ? 'Rechazando...' : 'Confirmar rechazo'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
