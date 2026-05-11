export type ViewMode = 'table' | 'cards'

interface ViewSwitcherProps {
  value: ViewMode
  onChange: (mode: ViewMode) => void
  modes?: ViewMode[]
}

const labels: Record<ViewMode, string> = {
  table: 'Tabla',
  cards: 'Tarjetas',
}

const icons: Record<ViewMode, React.ReactNode> = {
  table: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18M10 4v16M4 4h16a1 1 0 011 1v14a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1z" />
    </svg>
  ),
  cards: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
    </svg>
  ),
}

export function ViewSwitcher({ value, onChange, modes = ['table', 'cards'] }: ViewSwitcherProps) {
  return (
    <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden bg-white">
      {modes.map((mode) => (
        <button
          key={mode}
          onClick={() => onChange(mode)}
          title={labels[mode]}
          className={`${mode === 'table' ? 'hidden sm:flex' : 'flex'} items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors ${
            value === mode
              ? 'bg-blue-600 text-white'
              : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          {icons[mode]}
          <span className="hidden sm:inline">{labels[mode]}</span>
        </button>
      ))}
    </div>
  )
}
