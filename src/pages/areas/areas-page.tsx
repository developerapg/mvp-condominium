import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CommonArea } from '@/domain/types/domain.types'
import { getCommonAreas } from '@/services/reservations.service'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { ViewSwitcher, type ViewMode } from '@/components/ui/view-switcher'
import { useDefaultViewMode } from '@/hooks/use-default-view-mode'

const dayNames: Record<string, string> = {
  monday: 'Lun', tuesday: 'Mar', wednesday: 'Mié',
  thursday: 'Jue', friday: 'Vie', saturday: 'Sáb', sunday: 'Dom',
}

function ScheduleSummary({ hours }: { hours: CommonArea['operating_hours'] }) {
  return (
    <div className="flex flex-wrap gap-1 mt-2">
      {Object.entries(hours).map(([day, val]) => (
        <span
          key={day}
          className={`px-1.5 py-0.5 text-xs rounded font-medium ${
            val === 'CLOSED' ? 'bg-slate-100 text-slate-400 line-through' : 'bg-blue-50 text-blue-700'
          }`}
          title={val === 'CLOSED' ? 'Cerrado' : `${val.open} - ${val.close}`}
        >
          {dayNames[day]}
          {val !== 'CLOSED' && <span className="hidden sm:inline"> {val.open}-{val.close}</span>}
        </span>
      ))}
    </div>
  )
}

function AreaCard({ area, onReserve }: { area: CommonArea; onReserve: (id: string) => void }) {
  const isActive = area.status === 'ACTIVE'
  const borderColor = isActive ? 'border-l-green-400' : 'border-l-amber-400'
  return (
    <div className={`bg-white border border-slate-200 border-l-4 ${borderColor} rounded-xl p-5 flex flex-col shadow-sm ${!isActive ? 'opacity-70' : ''}`}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-semibold text-slate-800">{area.name}</h3>
        <div className="flex items-center gap-1.5 shrink-0">
          {isActive && (
            <button
              onClick={() => onReserve(area.id)}
              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
              title="Reservar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </button>
          )}
          <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
            isActive ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
          }`}>
            {isActive ? 'Disponible' : 'Mantenimiento'}
          </span>
        </div>
      </div>
      <p className="text-sm text-slate-500 flex-1">{area.description}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Cap. {area.capacity}
        </span>
        <span className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {area.deposit_required === 0 ? 'Sin depósito' : `$${area.deposit_required.toLocaleString('es-CO')}`}
        </span>
      </div>
      <ScheduleSummary hours={area.operating_hours} />
      {isActive && (
        <button
          onClick={() => onReserve(area.id)}
          className="mt-4 w-full py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          Reservar
        </button>
      )}
      {!isActive && (
        <p className="text-xs text-amber-600 mt-3">No disponible para reservas en este momento.</p>
      )}
    </div>
  )
}

export default function AreasPage() {
  const navigate = useNavigate()
  const [areas, setAreas] = useState<CommonArea[]>([])
  const [loading, setLoading] = useState(true)
  const defaultMode = useDefaultViewMode()
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setAreas(await getCommonAreas())
    } catch {
      // continuar con lista vacía
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const onReserve = (id: string) => navigate(`/app/reservations/new?area=${id}`)
  const active = areas.filter((a) => a.status === 'ACTIVE')
  const maintenance = areas.filter((a) => a.status === 'MAINTENANCE')

  const columns: ColumnDef<CommonArea>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (a) => <span className="font-mono text-xs text-slate-500">{a.id}</span>,
    },
    {
      key: 'name',
      header: 'Nombre',
      sortable: true,
      render: (a) => <span className="font-medium text-slate-800">{a.name}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      sortable: true,
      render: (a) => (
        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${a.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
          {a.status === 'ACTIVE' ? 'Disponible' : 'Mantenimiento'}
        </span>
      ),
    },
    {
      key: 'capacity',
      header: 'Capacidad',
      sortable: true,
      render: (a) => <span className="text-slate-600">{a.capacity} pers.</span>,
    },
    {
      key: 'deposit_required',
      header: 'Depósito',
      render: (a) => <span className="text-slate-600">{a.deposit_required === 0 ? 'No' : `$${a.deposit_required.toLocaleString('es-CO')}`}</span>,
    },
    {
      key: 'approval_mode',
      header: 'Aprobación',
      render: (a) => <span className="text-xs text-slate-500">{a.approval_mode === 'AUTO' ? 'Automática' : 'Manual'}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (a) => a.status === 'ACTIVE' ? (
        <button
          onClick={() => onReserve(a.id)}
          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
          title="Reservar"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>
      ) : null,
      className: 'w-12',
    },
  ]

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Zonas Comunes</h2>
          <p className="text-sm text-slate-500 mt-0.5">Espacios disponibles para reservar</p>
        </div>
        <ViewSwitcher value={viewMode} onChange={setViewMode} />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-52 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      ) : viewMode === 'table' ? (
        <DataTable
          data={areas}
          columns={columns}
          rowKey={(a) => a.id}
          filterFn={(a, q) => a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q)}
          filterPlaceholder="Buscar área..."
          emptyMessage="No hay áreas registradas."
        />
      ) : (
        <>
          {active.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {active.map((area) => <AreaCard key={area.id} area={area} onReserve={onReserve} />)}
            </div>
          )}
          {maintenance.length > 0 && (
            <>
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">En mantenimiento</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {maintenance.map((area) => <AreaCard key={area.id} area={area} onReserve={onReserve} />)}
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
