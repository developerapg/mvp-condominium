import { useState, useEffect } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import { db } from '@/mocks/mock-local-repository'
import { getUnreadCount } from '@/services/pqr.service'

export default function AppShellLayout() {
  const { userId, clearUserId } = useAuthStore()
  const navigate = useNavigate()
  const { users } = db.snapshot()
  const user = users.find((u) => u.id === userId)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [unreadPqrCount, setUnreadPqrCount] = useState(0)

  useEffect(() => {
    if (!userId || !user) return
    void (async () => {
      const count = await getUnreadCount(userId, user.role)
      setUnreadPqrCount(count)
    })()
  }, [userId, user])

  function handleLogout() {
    clearUserId()
    navigate('/login')
  }

  function handleReset() {
    if (!window.confirm('¿Reiniciar toda la data de prueba? Se perderán los cambios realizados en esta sesión.')) return
    db.reset()
    clearUserId()
    window.location.href = '/login'
  }

  const isAdmin = user?.role === 'ADMIN'

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
    }`

  const sectionLabel = (label: string) => (
    <p className={`pt-4 pb-1 text-xs font-semibold text-slate-400 uppercase tracking-wider transition-all ${
      sidebarOpen ? 'px-3' : 'px-2 text-center'
    }`}>
      {sidebarOpen ? label : label.charAt(0)}
    </p>
  )

  const getIcon = (type: string) => {
    const iconClass = "w-5 h-5 shrink-0"
    const icons: Record<string, React.ReactNode> = {
      dashboard: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-3m0 0l7-4 7 4M5 9v10a1 1 0 001 1h12a1 1 0 001-1V9m-9 4l4 2m-2-2l-4-2" /></svg>,
      buildings: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" /></svg>,
      units: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" /></svg>,
      users: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 12H9m6 0a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
      queue: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>,
      areas: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /></svg>,
      reservas: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
      pqr: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v12a2 2 0 01-2 2h-3l-4 4z" /></svg>,
      profile: <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
    }
    return icons[type] || null
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className={`shrink-0 bg-white border-r border-slate-200 flex flex-col transition-all duration-300 ${
        sidebarOpen ? 'w-60' : 'w-20'
      }`}>
        <div className={`border-b border-slate-200 flex items-center justify-between transition-all ${
          sidebarOpen ? 'p-4' : 'p-2'
        }`}>
          {sidebarOpen && (
            <>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-blue-600">Condominium</h1>
                <p className="text-xs text-slate-500 mt-0.5 truncate">{user?.name}</p>
                <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded-full bg-blue-50 text-blue-700 font-medium">
                  {isAdmin ? 'Adm.' : 'Prop.'}
                </span>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-lg transition-colors text-slate-400"
                title="Contraer menú"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            </>
          )}
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="w-full p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-400 flex justify-center"
              title="Expandir menú"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>

        <nav className="flex-1 p-2 overflow-y-auto space-y-1">
          <NavLink to="/app" end className={linkClass} title="Dashboard">
            {getIcon('dashboard')}
            {sidebarOpen && <span>Dashboard</span>}
          </NavLink>

          {isAdmin ? (
            <>
              {sectionLabel('Gestión Core')}
              <NavLink to="/app/core/buildings" className={linkClass} title="Torres y Bloques">
                {getIcon('buildings')}
                {sidebarOpen && <span>Torres y Bloques</span>}
              </NavLink>
              <NavLink to="/app/core/units" className={linkClass} title="Unidades">
                {getIcon('units')}
                {sidebarOpen && <span>Unidades</span>}
              </NavLink>
              <NavLink to="/app/core/users" className={linkClass} title="Usuarios">
                {getIcon('users')}
                {sidebarOpen && <span>Usuarios</span>}
              </NavLink>

              {sectionLabel('Zonas Comunes')}
              <NavLink to="/app/admin/reservations" className={linkClass} title="Resrevaciones">
                {getIcon('queue')}
                {sidebarOpen && <span>Reservaciones</span>}
              </NavLink>
              <NavLink to="/app/admin/areas" className={linkClass} title="Administrar zonas">
                {getIcon('areas')}
                {sidebarOpen && <span>Administrar zonas</span>}
              </NavLink>

              {sectionLabel('PQR')}
              <NavLink to="admin/pqr" className={linkClass} title="Tickets radicados">
                {getIcon('pqr')}
                {sidebarOpen && (
                  <div className="flex items-center justify-between flex-1">
                    <span>Tickets radicados</span>
                    {unreadPqrCount > 0 && (
                      <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                        {unreadPqrCount}
                      </span>
                    )}
                  </div>
                )}
              </NavLink>
            </>
          ) : (
            <>
              {sectionLabel('Zonas Comunes')}
              <NavLink to="/app/areas" className={linkClass} title="Áreas disponibles">
                {getIcon('areas')}
                {sidebarOpen && <span>Áreas disponibles</span>}
              </NavLink>
              <NavLink to="/app/reservations" end className={linkClass} title="Mis reservas">
                {getIcon('reservas')}
                {sidebarOpen && <span>Mis reservas</span>}
              </NavLink>
              <NavLink to="/app/reservations/new" className={linkClass} title="Nueva reserva">
                {getIcon('reservas')}
                {sidebarOpen && <span>Nueva reserva</span>}
              </NavLink>

              {sectionLabel('PQR')}
              <NavLink to="/app/pqr" className={linkClass} title="Mis tickets">
                {getIcon('pqr')}
                {sidebarOpen && (
                  <div className="flex items-center justify-between flex-1">
                    <span>Mis tickets</span>
                    {unreadPqrCount > 0 && (
                      <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                        {unreadPqrCount}
                      </span>
                    )}
                  </div>
                )}
              </NavLink>
              <NavLink to="/app/pqr/new" className={linkClass} title="Radicar PQR">
                {getIcon('pqr')}
                {sidebarOpen && <span>Radicar PQR</span>}
              </NavLink>

              {sectionLabel('Mi Cuenta')}
              <NavLink to="/app/profile" className={linkClass} title="Perfil">
                {getIcon('profile')}
                {sidebarOpen && <span>Perfil</span>}
              </NavLink>
            </>
          )}
        </nav>

        <div className={`border-t border-slate-200 space-y-1 transition-all ${
          sidebarOpen ? 'p-2' : 'p-1'
        }`}>
          {isAdmin && (
            <button
              onClick={handleReset}
              className={`w-full px-3 py-2 text-sm text-amber-600 hover:bg-amber-50 rounded-lg transition-colors flex items-center gap-2 ${
                !sidebarOpen && 'justify-center'
              }`}
              title="Reiniciar data"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {sidebarOpen && <span>Reiniciar</span>}
            </button>
          )}
          <button
            onClick={handleLogout}
            className={`w-full px-3 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors flex items-center gap-2 ${
              !sidebarOpen && 'justify-center'
            }`}
            title="Cerrar sesión"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {sidebarOpen && <span>Cerrar</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  )
}
