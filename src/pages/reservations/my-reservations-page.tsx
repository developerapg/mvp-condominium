import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Reservation, CommonArea } from '@/domain/types/mock-database.types'
import { getReservations, getCommonAreas, confirmDeposit, cancelReservation } from '@/services/reservations.service'
import { useAuthStore } from '@/stores/auth-store'
import ReservationStatusBadge from '@/components/ui/reservation-status-badge'
import Modal from '@/components/ui/modal'

export default function MyReservationsPage() {
  const userId = useAuthStore((s) => s.userId)!
  const navigate = useNavigate()

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [areas, setAreas] = useState<CommonArea[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null)
  const [error, setError] = useState('')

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

  if (loading) return <div className="p-6 text-slate-400">Cargando...</div>

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Mis Reservas</h2>
          <p className="text-sm text-slate-500 mt-0.5">{reservations.length} reserva(s) registrada(s)</p>
        </div>
        <button
          onClick={() => navigate('/app/reservations/new')}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          + Nueva reserva
        </button>
      </div>

      {reservations.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">No tienes reservas aún</p>
          <button onClick={() => navigate('/app/areas')} className="mt-3 text-blue-600 text-sm hover:underline">
            Ver zonas disponibles
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {reservations.map((r) => {
            const start = new Date(r.start_datetime)
            const end = new Date(r.end_datetime)
            const area = areas.find((a) => a.id === r.area_id)
            return (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-medium text-slate-800">{getAreaName(r.area_id)}</p>
                      <ReservationStatusBadge status={r.status} />
                    </div>
                    <p className="text-sm text-slate-500 capitalize">
                      {format(start, "EEEE d 'de' MMMM yyyy", { locale: es })}
                      {' · '}{format(start, 'HH:mm')} – {format(end, 'HH:mm')}
                    </p>
                    {r.rejected_reason && (
                      <p className="text-xs text-red-500 mt-1 bg-red-50 px-2 py-1 rounded">
                        Motivo: {r.rejected_reason}
                      </p>
                    )}
                    {r.status === 'PENDING_DEPOSIT' && area && (
                      <p className="text-xs text-amber-600 mt-1">
                        Deposita ${area.deposit_required.toLocaleString('es-CO')} y confirma el pago para continuar.
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 flex flex-col gap-2 items-end">
                    {r.status === 'PENDING_DEPOSIT' && (
                      <button
                        onClick={() => void handleConfirmDeposit(r.id)}
                        disabled={actionLoading === r.id}
                        className="px-3 py-1.5 bg-amber-500 text-white text-xs font-medium rounded-lg hover:bg-amber-600 disabled:opacity-50 transition-colors"
                      >
                        {actionLoading === r.id ? '...' : 'Confirmar pago'}
                      </button>
                    )}
                    {canCancel(r) && (
                      <button
                        onClick={() => setCancelTarget(r)}
                        disabled={actionLoading === r.id}
                        className="px-3 py-1.5 border border-red-200 text-red-500 text-xs font-medium rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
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
              <strong>
                {format(new Date(cancelTarget.start_datetime), "d 'de' MMMM", { locale: es })}
              </strong>{' '}
              en <strong>{getAreaName(cancelTarget.area_id)}</strong>?
            </p>
            {error && <p className="text-red-500 text-sm bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
            <div className="flex gap-3">
              <button onClick={() => { setCancelTarget(null); setError('') }} className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50">
                Volver
              </button>
              <button
                onClick={() => void handleCancel()}
                disabled={actionLoading !== null}
                className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? 'Cancelando...' : 'Sí, cancelar'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
