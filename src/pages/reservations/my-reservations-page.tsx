import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Reservation, CommonArea } from '@/domain/types/domain.types'
import { getReservations, getCommonAreas, confirmDeposit, cancelReservation } from '@/services/reservations.service'
import { useAuthStore } from '@/stores/auth-store'
import ReservationStatusBadge from '@/components/ui/reservation-status-badge'
import PageSkeleton from '@/components/ui/page-skeleton'
import Modal from '@/components/ui/modal'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { ViewSwitcher, type ViewMode } from '@/components/ui/view-switcher'
import { useDefaultViewMode } from '@/hooks/use-default-view-mode'
import FabButton from '@/components/ui/fab-button'

const statusBorder: Record<string, string> = {
  PENDING_DEPOSIT: 'border-l-amber-400',
  PENDING_APPROVAL: 'border-l-yellow-400',
  APPROVED: 'border-l-green-400',
  REJECTED: 'border-l-red-400',
  CANCELLED: 'border-l-slate-300',
  COMPLETED: 'border-l-slate-400',
}

export default function MyReservationsPage() {
  const userId = useAuthStore((s) => s.user?.id)!
  const navigate = useNavigate()

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [areas, setAreas] = useState<CommonArea[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null)
  const [error, setError] = useState('')
  const defaultMode = useDefaultViewMode()
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode)
  const [filterQuery, setFilterQuery] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [r, a] = await Promise.all([getReservations(), getCommonAreas()])
    setReservations(r.filter((x) => x.user_id === userId).sort((a, b) =>
      new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime()
    ))
    setAreas(a)
    setLoading(false)
  }, [userId])

  useEffect(() => { void load() }, [load])

  const getAreaName = (id: string) => areas.find((a) => a.id === id)?.name ?? id

  async function handleConfirmDeposit(id: string) {
    setActionLoading(id)
    await confirmDeposit(id)
    setActionLoading(null)
    void load()
  }

  async function handleCancel() {
    if (!cancelTarget) return
    setError('')
    setActionLoading(cancelTarget.id)
    try {
      await cancelReservation(cancelTarget.id)
      setCancelTarget(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cancelar')
    }
    setActionLoading(null)
    void load()
  }

  const canCancel = (r: Reservation) =>
    (r.status === 'APPROVED' || r.status === 'PENDING_APPROVAL' || r.status === 'PENDING_DEPOSIT') &&
    new Date(r.start_datetime).getTime() - Date.now() > 24 * 3_600_000

  const columns: ColumnDef<Reservation>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (r) => (
        <button onClick={() => navigate(`/app/reservations/${r.id}`)} className="font-mono text-xs text-blue-600 hover:underline">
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
      render: (r) => (
        <div className="flex items-center gap-1 justify-end">
          {r.status === 'PENDING_DEPOSIT' && (
            <button
              onClick={() => void handleConfirmDeposit(r.id)}
              disabled={actionLoading === r.id}
              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 disabled:opacity-40 transition-colors"
              title="Confirmar pago"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          )}
          {canCancel(r) && (
            <button
              onClick={() => setCancelTarget(r)}
              disabled={actionLoading === r.id}
              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
              title="Cancelar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      ),
      className: 'w-16',
    },
  ]

  if (loading) return <PageSkeleton rows={5} />

  const filteredReservations = filterQuery
    ? reservations.filter((r) =>
        r.id.toLowerCase().includes(filterQuery.toLowerCase()) ||
        getAreaName(r.area_id).toLowerCase().includes(filterQuery.toLowerCase())
      )
    : reservations

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Mis Reservas</h2>
          <p className="text-sm text-slate-500 mt-0.5">{reservations.length} reserva(s) registrada(s)</p>
        </div>
        <div className="flex items-center gap-2">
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

      {reservations.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">No tienes reservas aún</p>
          <button onClick={() => navigate('/app/areas')} className="mt-3 text-blue-600 text-sm hover:underline">
            Ver zonas disponibles
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <DataTable
          data={filteredReservations}
          columns={columns}
          rowKey={(r) => r.id}
          externalFilter
          emptyMessage="No se encontraron reservas."
        />
      ) : filteredReservations.length === 0 ? (
        <div className="text-center py-12 text-slate-400">No se encontraron reservas.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredReservations.map((r) => {
            const start = new Date(r.start_datetime)
            const end = new Date(r.end_datetime)
            const area = areas.find((a) => a.id === r.area_id)
            const borderColor = statusBorder[r.status] ?? 'border-l-slate-300'
            return (
              <div key={r.id} className={`bg-white border border-slate-200 border-l-4 ${borderColor} rounded-xl p-4 shadow-sm`}>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800 truncate">{getAreaName(r.area_id)}</p>
                    <p className="font-mono text-xs text-slate-400 mt-0.5">{r.id}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <button onClick={() => navigate(`/app/reservations/${r.id}`)}
                      className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors" title="Ver detalle">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>
                    {r.status === 'PENDING_DEPOSIT' && (
                      <button
                        onClick={() => void handleConfirmDeposit(r.id)}
                        disabled={actionLoading === r.id}
                        className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 disabled:opacity-40 transition-colors"
                        title="Confirmar pago"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </button>
                    )}
                    {canCancel(r) && (
                      <button
                        onClick={() => setCancelTarget(r)}
                        disabled={actionLoading === r.id}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
                        title="Cancelar"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-slate-500 capitalize mt-2">
                  {format(start, "d MMM yyyy", { locale: es })} · {format(start, 'HH:mm')} – {format(end, 'HH:mm')}
                </p>
                {r.status === 'PENDING_DEPOSIT' && area && (
                  <p className="text-xs text-amber-600 mt-1">
                    Depósito: ${area.deposit_required.toLocaleString('es-CO')}
                  </p>
                )}
                {r.rejected_reason && (
                  <p className="text-xs text-red-500 mt-1 bg-red-50 px-2 py-1 rounded line-clamp-2">
                    {r.rejected_reason}
                  </p>
                )}
                <div className="mt-3">
                  <ReservationStatusBadge status={r.status} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={cancelTarget !== null} title="Cancelar reserva" onClose={() => { setCancelTarget(null); setError('') }}>
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              ¿Confirmas la cancelación de la reserva del{' '}
              <strong>{format(new Date(cancelTarget.start_datetime), "d 'de' MMMM", { locale: es })}</strong>{' '}
              en <strong>{getAreaName(cancelTarget.area_id)}</strong>?
            </p>
            {error && <p className="text-red-500 text-sm bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
            <div className="flex gap-3">
              <button onClick={() => { setCancelTarget(null); setError('') }}
                className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50">
                Volver
              </button>
              <button onClick={() => void handleCancel()} disabled={actionLoading !== null}
                className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50">
                {actionLoading ? 'Cancelando...' : 'Sí, cancelar'}
              </button>
            </div>
          </div>
        )}
      </Modal>
      <FabButton onClick={() => navigate('/app/reservations/new')} label="Nueva reserva" />
    </div>
  )
}
