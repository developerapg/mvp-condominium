import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CommonArea } from '@/domain/types/mock-database.types'
import { getCommonAreas } from '@/services/reservations.service'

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
            val === 'CLOSED'
              ? 'bg-slate-100 text-slate-400 line-through'
              : 'bg-blue-50 text-blue-700'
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

export default function AreasPage() {
  const navigate = useNavigate()
  const [areas, setAreas] = useState<CommonArea[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setAreas(await getCommonAreas())
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  const active = areas.filter((a) => a.status === 'ACTIVE')
  const maintenance = areas.filter((a) => a.status === 'MAINTENANCE')

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-800">Zonas Comunes</h2>
        <p className="text-sm text-slate-500 mt-0.5">Espacios disponibles para reservar</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-52 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              {active.map((area) => (
                <div key={area.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-semibold text-slate-800">{area.name}</h3>
                    <span className="shrink-0 px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-700">
                      Disponible
                    </span>
                  </div>

                  <p className="text-sm text-slate-500 flex-1">{area.description}</p>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
                    <span>👥 Capacidad: <strong>{area.capacity}</strong></span>
                    <span>
                      💰 Depósito:{' '}
                      <strong>
                        {area.deposit_required === 0
                          ? 'Sin depósito'
                          : `$${area.deposit_required.toLocaleString('es-CO')}`}
                      </strong>
                    </span>
                  </div>

                  <ScheduleSummary hours={area.operating_hours} />

                  <button
                    onClick={() => navigate(`/app/reservations/new?area=${area.id}`)}
                    className="mt-4 w-full py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Reservar
                  </button>
                </div>
              ))}
            </div>
          )}

          {maintenance.length > 0 && (
            <>
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">
                En mantenimiento
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {maintenance.map((area) => (
                  <div key={area.id} className="bg-slate-50 border border-slate-200 rounded-xl p-5 opacity-70">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-slate-600">{area.name}</h3>
                      <span className="shrink-0 px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-700">
                        Mantenimiento
                      </span>
                    </div>
                    <p className="text-sm text-slate-400">{area.description}</p>
                    <p className="text-xs text-amber-600 mt-3">
                      No disponible para reservas en este momento.
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
