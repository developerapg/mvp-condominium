import { useState, useEffect, useRef } from 'react'

interface UserAvatarMenuProps {
  userName?: string
  isAdmin: boolean
  onLogout: () => void
  onReset: () => void
  onNavigate: (path: string) => void
}

export default function UserAvatarMenu({ userName, isAdmin, onLogout, onReset, onNavigate }: UserAvatarMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const initials = userName
    ? userName.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
    : '??'

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside)
      document.addEventListener('keydown', handleEsc)
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-9 h-9 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center cursor-pointer hover:bg-blue-700 transition-colors"
        aria-label="Menú de usuario"
      >
        {initials}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 bg-white border border-slate-200 rounded-xl shadow-lg py-1 min-w-[200px]">
          {/* User info */}
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-800 truncate">{userName ?? 'Usuario'}</p>
            <span className="inline-block mt-0.5 px-2 py-0.5 text-xs rounded-full bg-blue-50 text-blue-700 font-medium">
              {isAdmin ? 'Administrador' : 'Propietario'}
            </span>
          </div>

          {/* Perfil */}
          <button
            onClick={() => { onNavigate('/app/profile'); setOpen(false) }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Perfil
          </button>

          {isAdmin && (
            <>
              <hr className="my-1 border-slate-100" />
              {/* Cambiar edificio — disabled */}
              <button
                disabled
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
                </svg>
                Cambiar edificio
                <span className="ml-auto text-xs text-slate-300">Pronto</span>
              </button>
              {/* Reiniciar data */}
              <button
                onClick={() => { setOpen(false); onReset() }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-amber-600 hover:bg-amber-50 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Reiniciar data
              </button>
            </>
          )}

          <hr className="my-1 border-slate-100" />
          {/* Cerrar sesión */}
          <button
            onClick={() => { setOpen(false); onLogout() }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}
