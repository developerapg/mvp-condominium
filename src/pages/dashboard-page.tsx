import { useAuthStore } from '@/stores/auth-store'
import { db } from '@/mocks/mock-local-repository'

export default function DashboardPage() {
  const userId = useAuthStore((s) => s.userId)
  const snap = db.snapshot()
  const user = snap.users.find((u) => u.id === userId)
  const isAdmin = user?.role === 'ADMIN'

  const stats = isAdmin
    ? [
        { label: 'Torres / Bloques', value: snap.buildings.length },
        { label: 'Unidades', value: snap.units.length },
        { label: 'Usuarios registrados', value: snap.users.length },
        {
          label: 'Reservas pendientes',
          value: snap.reservations.filter(
            (r) => r.status === 'PENDING_APPROVAL' || r.status === 'PENDING_DEPOSIT',
          ).length,
        },
        {
          label: 'Tickets abiertos',
          value: snap.pqr_tickets.filter(
            (t) => t.status === 'OPEN' || t.status === 'IN_REVIEW',
          ).length,
        },
      ]
    : [
        {
          label: 'Mis unidades',
          value: snap.ownerships.filter((o) => o.user_id === userId && o.status === 'ACTIVE').length,
        },
        {
          label: 'Mis reservas activas',
          value: snap.reservations.filter(
            (r) => r.user_id === userId && r.status === 'APPROVED',
          ).length,
        },
        {
          label: 'Mis tickets activos',
          value: snap.pqr_tickets.filter(
            (t) =>
              t.user_id === userId && t.status !== 'CLOSED' && t.status !== 'FORCE_CLOSED',
          ).length,
        },
      ]

  return (
    <div className="p-6 max-w-4xl">
      <h2 className="text-xl font-semibold text-slate-800 mb-0.5">
        Bienvenido, {user?.name}
      </h2>
      <p className="text-slate-500 text-sm mb-6">
        {isAdmin ? 'Panel de administración' : 'Panel de propietario'}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="text-3xl font-bold text-slate-800 mt-1">{stat.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
