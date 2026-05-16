import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import type { Building, Unit, Ownership, Reservation, CommonArea, PqrTicket } from '@/domain/types/domain.types'
import type { SafeUser } from '@/services/auth.service'
import { getBuildings, getUnits, getUsers, getOwnershipsByUser } from '@/services/core.service'
import { getReservations, getCommonAreas } from '@/services/reservations.service'
import { getTickets } from '@/services/pqr.service'

function cnt<T>(arr: T[] | null, pred?: (item: T) => boolean): string {
  if (arr === null) return '—'
  return String(pred ? arr.filter(pred).length : arr.length)
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role === 'ADMIN'

  const [loading, setLoading] = useState(true)
  const [buildings, setBuildings] = useState<Building[] | null>(null)
  const [units, setUnits] = useState<Unit[] | null>(null)
  const [allUsers, setAllUsers] = useState<SafeUser[] | null>(null)
  const [reservations, setReservations] = useState<Reservation[] | null>(null)
  const [tickets, setTickets] = useState<PqrTicket[] | null>(null)
  const [areas, setAreas] = useState<CommonArea[] | null>(null)
  const [myOwnerships, setMyOwnerships] = useState<Ownership[] | null>(null)

  useEffect(() => {
    if (!user) return
    setLoading(true)
    void (async () => {
      if (isAdmin) {
        const [b, u, usr, res, tix, ar] = await Promise.allSettled([
          getBuildings(),
          getUnits(),
          getUsers(),
          getReservations(),
          getTickets(),
          getCommonAreas(),
        ])
        setBuildings(b.status === 'fulfilled' ? b.value : null)
        setUnits(u.status === 'fulfilled' ? u.value : null)
        setAllUsers(usr.status === 'fulfilled' ? usr.value : null)
        setReservations(res.status === 'fulfilled' ? res.value : null)
        setTickets(tix.status === 'fulfilled' ? tix.value : null)
        setAreas(ar.status === 'fulfilled' ? ar.value : null)
      } else {
        const [own, res, tix] = await Promise.allSettled([
          getOwnershipsByUser(user.id),
          getReservations(),
          getTickets(),
        ])
        setMyOwnerships(own.status === 'fulfilled' ? own.value : null)
        setReservations(
          res.status === 'fulfilled'
            ? res.value.filter((r) => r.user_id === user.id)
            : null,
        )
        setTickets(
          tix.status === 'fulfilled'
            ? tix.value.filter((t) => t.user_id === user.id)
            : null,
        )
      }
      setLoading(false)
    })()
  }, [user, isAdmin])

  const adminStats = [
    {
      label: 'Torres / Bloques',
      value: cnt(buildings),
      sub: `${cnt(units)} unidades registradas`,
      href: '/app/core/buildings',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>,
      color: 'border-l-blue-400 text-blue-600',
    },
    {
      label: 'Usuarios registrados',
      value: cnt(allUsers),
      sub: `${cnt(allUsers, (u) => u.status === 'PENDING')} pendientes de aprobación`,
      href: '/app/core/users',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
      color: 'border-l-indigo-400 text-indigo-600',
    },
    {
      label: 'Reservas pendientes',
      value: cnt(reservations, (r) => r.status === 'PENDING_DEPOSIT' || r.status === 'PENDING_APPROVAL'),
      sub: 'Requieren revisión o confirmación',
      href: '/app/admin/reservations',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
      color: 'border-l-amber-400 text-amber-600',
    },
    {
      label: 'Tickets abiertos',
      value: cnt(tickets, (t) => t.status !== 'CLOSED' && t.status !== 'FORCE_CLOSED'),
      sub: 'Con SLA activo',
      href: '/app/admin/pqr',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>,
      color: 'border-l-red-400 text-red-600',
    },
    {
      label: 'Áreas comunes activas',
      value: cnt(areas, (a) => a.status === 'ACTIVE'),
      sub: `${cnt(areas, (a) => a.status === 'MAINTENANCE')} en mantenimiento`,
      href: '/app/admin/areas',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
      color: 'border-l-green-400 text-green-600',
    },
    {
      label: 'Propietarios pendientes',
      value: cnt(allUsers, (u) => u.status === 'PENDING' && u.role === 'OWNER'),
      sub: 'Solicitudes sin aprobar',
      href: '/app/core/users',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>,
      color: 'border-l-orange-400 text-orange-600',
    },
  ]

  const ownerStats = [
    {
      label: 'Mis unidades',
      value: cnt(myOwnerships, (o) => o.status === 'ACTIVE'),
      sub: 'Unidades asignadas activas',
      href: '/app/areas',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>,
      color: 'border-l-blue-400 text-blue-600',
    },
    {
      label: 'Mis reservas activas',
      value: cnt(reservations, (r) =>
        r.status === 'PENDING_DEPOSIT' || r.status === 'PENDING_APPROVAL' || r.status === 'APPROVED',
      ),
      sub: 'En espera de aprobación',
      href: '/app/reservations',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
      color: 'border-l-green-400 text-green-600',
    },
    {
      label: 'Mis tickets activos',
      value: cnt(tickets, (t) => t.status !== 'CLOSED' && t.status !== 'FORCE_CLOSED'),
      sub: 'Esperan tu respuesta',
      href: '/app/pqr',
      icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>,
      color: 'border-l-amber-400 text-amber-600',
    },
  ]

  const stats = isAdmin ? adminStats : ownerStats

  return (
    <div className="max-w-4xl">
      <h2 className="text-xl font-semibold text-slate-800 mb-0.5">
        Bienvenido, {user?.name}
      </h2>
      <p className="text-slate-500 text-sm mb-6">
        {isAdmin ? 'Panel de administración' : 'Panel de propietario'}
      </p>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: isAdmin ? 6 : 3 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-slate-200 p-5 animate-pulse"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="h-5 w-5 bg-slate-200 rounded" />
                <div className="h-4 w-4 bg-slate-100 rounded" />
              </div>
              <div className="h-3 w-28 bg-slate-100 rounded mb-2" />
              <div className="h-8 w-10 bg-slate-200 rounded mb-2" />
              <div className="h-2.5 w-36 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stats.map((stat) => (
            <button
              key={stat.label}
              onClick={() => navigate(stat.href)}
              className={`bg-white rounded-xl border border-slate-200 border-l-4 ${stat.color.split(' ')[0]} p-5 text-left hover:shadow-md transition-shadow group`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`${stat.color.split(' ')[1]}`}>{stat.icon}</div>
                <svg className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
              <p className="text-sm text-slate-500 mb-1">{stat.label}</p>
              <p className={`text-3xl font-bold ${stat.color.split(' ')[1]}`}>{stat.value}</p>
              {stat.sub && <p className="text-xs text-slate-400 mt-1.5">{stat.sub}</p>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
