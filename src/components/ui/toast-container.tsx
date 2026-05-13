import { useToastStore, type ToastType } from '@/stores/toast-store'

const STYLES: Record<ToastType, { bar: string; icon: string; text: string }> = {
  success: { bar: 'bg-green-500', icon: 'text-green-500', text: 'text-green-900' },
  error:   { bar: 'bg-red-500',   icon: 'text-red-500',   text: 'text-red-900' },
  warning: { bar: 'bg-amber-500', icon: 'text-amber-500', text: 'text-amber-900' },
  info:    { bar: 'bg-blue-500',  icon: 'text-blue-500',  text: 'text-blue-900' },
}

const ICONS: Record<ToastType, React.ReactNode> = {
  success: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />,
  error:   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />,
  warning: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 100 18A9 9 0 0012 3z" />,
  info:    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20A10 10 0 0012 2z" />,
}

export default function ToastContainer() {
  const { toasts, removeToast } = useToastStore()

  if (toasts.length === 0) return null

  return (
    <div
      className="fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const s = STYLES[toast.type]
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden animate-in slide-in-from-right-2 duration-200"
          >
            <div className={`w-1 self-stretch shrink-0 ${s.bar}`} />
            <div className="flex items-start gap-2 py-3 pr-1 flex-1 min-w-0">
              <svg className={`w-4 h-4 shrink-0 mt-0.5 ${s.icon}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {ICONS[toast.type]}
              </svg>
              <p className={`text-sm leading-snug break-words ${s.text}`}>{toast.message}</p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="p-2 text-slate-400 hover:text-slate-600 shrink-0 transition-colors"
              aria-label="Cerrar"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
