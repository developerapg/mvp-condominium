import { useState, useEffect } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import { logout } from '@/services/auth.service'
import { getUnreadCount } from '@/services/pqr.service'
import AppBanner from '@/components/layout/app-banner'
import AppFooter from '@/components/layout/app-footer'
import ToastContainer from '@/components/ui/toast-container'

export default function AppShellLayout() {
  const { user, clearUser } = useAuthStore()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [unreadPqrCount, setUnreadPqrCount] = useState(0)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    void (async () => {
      try {
        const count = await getUnreadCount(user.id, user.role)
        if (!cancelled) setUnreadPqrCount(count)
      } catch {
        // badge queda en 0 si falla
      }
    })()
    return () => { cancelled = true }
  }, [user])

  async function handleLogout() {
    await logout()
    clearUser()
    navigate('/login')
  }

  function handleReset() {
    window.alert('La función de reinicio estará disponible en el panel de administración.')
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  const isAdmin = user?.role === 'ADMIN'

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
    }`

  const sectionLabel = (label: string) => (
    <p className="pt-4 pb-1 px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
      {label}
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
    <div className="h-screen flex flex-col overflow-hidden bg-slate-50">
      <AppBanner
        onMenuToggle={() => setMenuOpen(true)}
        userName={user?.name}
        isAdmin={isAdmin}
        onLogout={handleLogout}
        onReset={handleReset}
        onNavigate={navigate}
      />

      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 ${
          menuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={closeMenu}
      />

      {/* Sidebar drawer — always overlay, desktop + mobile */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 flex flex-col bg-white border-r border-slate-200 shadow-xl overflow-hidden
        transform transition-transform duration-300
        ${menuOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Drawer header */}
        <div className="border-b border-slate-200 flex items-center justify-between p-4">
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-blue-600">Condominium</h1>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{user?.name}</p>
            <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded-full bg-blue-50 text-blue-700 font-medium">
              {isAdmin ? 'Adm.' : 'Prop.'}
            </span>
          </div>
          <button
            onClick={closeMenu}
            className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors text-slate-400"
            title="Cerrar menú"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 p-2 overflow-y-auto space-y-1">
          <NavLink to="/app" end className={linkClass} onClick={closeMenu}>
            {getIcon('dashboard')}
            <span>Dashboard</span>
          </NavLink>

          {isAdmin ? (
            <>
              {sectionLabel('Gestión Core')}
              <NavLink to="/app/core/buildings" className={linkClass} onClick={closeMenu}>
                {getIcon('buildings')}
                <span>Torres y Bloques</span>
              </NavLink>
              <NavLink to="/app/core/units" className={linkClass} onClick={closeMenu}>
                {getIcon('units')}
                <span>Unidades</span>
              </NavLink>
              <NavLink to="/app/core/users" className={linkClass} onClick={closeMenu}>
                {getIcon('users')}
                <span>Usuarios</span>
              </NavLink>

              {sectionLabel('Zonas Comunes')}
              <NavLink to="/app/admin/reservations" className={linkClass} onClick={closeMenu}>
                {getIcon('queue')}
                <span>Reservaciones</span>
              </NavLink>
              <NavLink to="/app/admin/areas" className={linkClass} onClick={closeMenu}>
                {getIcon('areas')}
                <span>Administrar zonas</span>
              </NavLink>

              {sectionLabel('PQR')}
              <NavLink to="admin/pqr" end className={linkClass} onClick={closeMenu}>
                {getIcon('pqr')}
                <div className="flex items-center justify-between flex-1">
                  <span>Tickets radicados</span>
                  {unreadPqrCount > 0 && (
                    <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                      {unreadPqrCount}
                    </span>
                  )}
                </div>
              </NavLink>
            </>
          ) : (
            <>
              {sectionLabel('Zonas Comunes')}
              <NavLink to="/app/areas" className={linkClass} onClick={closeMenu}>
                {getIcon('areas')}
                <span>Áreas disponibles</span>
              </NavLink>
              <NavLink to="/app/reservations" end className={linkClass} onClick={closeMenu}>
                {getIcon('reservas')}
                <span>Mis reservas</span>
              </NavLink>

              {sectionLabel('PQR')}
              <NavLink to="/app/pqr" end className={linkClass} onClick={closeMenu}>
                {getIcon('pqr')}
                <div className="flex items-center justify-between flex-1">
                  <span>Mis tickets</span>
                  {unreadPqrCount > 0 && (
                    <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                      {unreadPqrCount}
                    </span>
                  )}
                </div>
              </NavLink>
              <NavLink to="/app/pqr/new" end className={linkClass} onClick={closeMenu}>
                {getIcon('pqr')}
                <span>Radicar PQR</span>
              </NavLink>

              {sectionLabel('Mi Cuenta')}
              <NavLink to="/app/profile" className={linkClass} onClick={closeMenu}>
                {getIcon('profile')}
                <span>Perfil</span>
              </NavLink>
            </>
          )}
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5">
        <Outlet />
      </main>
      <AppFooter />
      <ToastContainer />
    </div>
  )
}
