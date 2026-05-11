import { db } from '@/mocks/mock-local-repository'
import UserAvatarMenu from '@/components/layout/user-avatar-menu'

interface AppBannerProps {
  onMenuToggle?: () => void
  userName?: string
  isAdmin?: boolean
  onLogout?: () => void
  onReset?: () => void
  onNavigate?: (path: string) => void
}

export default function AppBanner({ onMenuToggle, userName, isAdmin = false, onLogout, onReset, onNavigate }: AppBannerProps) {
  const { buildings, units, common_areas } = db.snapshot()
  const building = buildings[0]

  if (!building) return null

  const activeUnits = units.filter((u) => u.building_id === building.id).length
  const totalAreas = common_areas.filter((a) => a.status === 'ACTIVE').length
  const typeLabel = building.type === 'TOWER' ? 'Torre' : 'Bloque'

  return (
    <div className="shrink-0 h-16 bg-white border-b border-slate-200 flex items-center px-4 sm:px-6 gap-3">
      {/* Hamburger — always visible */}
      {onMenuToggle && (
        <button
          onClick={onMenuToggle}
          className="p-2 -ml-1 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors shrink-0"
          aria-label="Abrir menú"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      )}

      <div className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-blue-600 shrink-0">
        <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
          />
        </svg>
      </div>

      <div className="min-w-0 flex-1">
        <h2 className="text-sm sm:text-base font-semibold text-slate-800 leading-tight truncate">
          {building.name}
        </h2>
        <p className="text-xs text-slate-400 leading-tight">{typeLabel} residencial</p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {/* Stats — desktop only */}
        <div className="hidden sm:flex items-center gap-3">
          {isAdmin ? (
            <>
              <button
                onClick={() => onNavigate?.('/app/core/units')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-500 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                {activeUnits} unidades
              </button>
              <button
                onClick={() => onNavigate?.('/app/admin/areas')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-500 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {totalAreas} áreas comunes
              </button>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-500">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                {activeUnits} unidades
              </span>
              <button
                onClick={() => onNavigate?.('/app/areas')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-500 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {totalAreas} áreas comunes
              </button>
            </>
          )}
        </div>

        {/* Avatar — always visible */}
        {onLogout && onReset && onNavigate && (
          <UserAvatarMenu
            userName={userName}
            isAdmin={isAdmin}
            onLogout={onLogout}
            onReset={onReset}
            onNavigate={onNavigate}
          />
        )}
      </div>
    </div>
  )
}
