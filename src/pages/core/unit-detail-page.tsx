import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import type { Unit, Building, Ownership, RelationshipType } from '@/domain/types/domain.types'
import type { SafeUser } from '@/services/auth.service'
import { getUnits, getBuildings, getOwnerships, getUsers } from '@/services/core.service'

const typeLabel: Record<Unit['type'], string> = {
  APARTMENT: 'Apartamento',
  PARKING: 'Parqueadero',
  STORAGE: 'Depósito',
}

const typeBadge: Record<Unit['type'], string> = {
  APARTMENT: 'bg-blue-100 text-blue-700',
  PARKING: 'bg-slate-100 text-slate-700',
  STORAGE: 'bg-amber-100 text-amber-700',
}

const relationshipLabel: Record<RelationshipType, string> = {
  OWNER: 'Propietario',
  TENANT: 'Arrendatario',
  RESIDENT: 'Residente',
}

const relationshipBadge: Record<RelationshipType, string> = {
  OWNER: 'bg-blue-100 text-blue-700',
  TENANT: 'bg-orange-100 text-orange-700',
  RESIDENT: 'bg-teal-100 text-teal-700',
}

interface OccupantRow {
  user: SafeUser
  ownership: Ownership
}

export default function UnitDetailPage() {
  const { unitId } = useParams<{ unitId: string }>()
  const navigate = useNavigate()

  const [unit, setUnit] = useState<Unit | null>(null)
  const [building, setBuilding] = useState<Building | null>(null)
  const [occupants, setOccupants] = useState<OccupantRow[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [units, buildings, ownerships, users] = await Promise.all([
        getUnits(), getBuildings(), getOwnerships(), getUsers(),
      ])

      const found = units.find((u) => u.id === unitId)
      if (!found) { setNotFound(true); return }

      setUnit(found)
      setBuilding(buildings.find((b) => b.id === found.building_id) ?? null)

      const rows: OccupantRow[] = ownerships
        .filter((o) => o.unit_id === unitId && o.status === 'ACTIVE')
        .map((o) => {
          const user = users.find((u) => u.id === o.user_id)
          return user ? { user, ownership: o } : null
        })
        .filter(Boolean) as OccupantRow[]

      setOccupants(rows)
    } catch {
      // continuar con estado vacío
    } finally {
      setLoading(false)
    }
  }, [unitId])

  useEffect(() => { void load() }, [load])

  if (loading) {
    return (
      <div className="p-6 max-w-3xl">
        <div className="h-8 w-48 bg-slate-100 rounded-lg animate-pulse mb-6" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      </div>
    )
  }

  if (notFound || !unit) {
    return (
      <div className="p-6 text-center py-20 text-slate-400">
        <p className="text-lg">Unidad no encontrada</p>
        <button onClick={() => navigate('/app/core/units')} className="mt-4 text-blue-600 text-sm hover:underline">
          Volver al listado
        </button>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-3xl">
      {/* Header */}
      <button
        onClick={() => navigate('/app/core/units')}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-5 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Volver a Unidades
      </button>

      <div className="flex items-start gap-4 mb-6">
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl font-semibold text-slate-800">{unit.full_name}</h2>
            <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${typeBadge[unit.type]}`}>
              {typeLabel[unit.type]}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{building?.name} · Identificador: {unit.identifier}</p>
        </div>
      </div>

      {/* Ficha técnica */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Datos de la unidad</h3>
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <dt className="text-xs text-slate-400">Edificio</dt>
            <dd className="text-sm font-medium text-slate-700 mt-0.5">{building?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Tipo</dt>
            <dd className="text-sm font-medium text-slate-700 mt-0.5">{typeLabel[unit.type]}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Identificador</dt>
            <dd className="text-sm font-medium text-slate-700 mt-0.5">{unit.identifier}</dd>
          </div>
          {unit.area_m2 != null && (
            <div>
              <dt className="text-xs text-slate-400">Área</dt>
              <dd className="text-sm font-medium text-slate-700 mt-0.5">{unit.area_m2} m²</dd>
            </div>
          )}
          {unit.coefficient != null && (
            <div>
              <dt className="text-xs text-slate-400">Coeficiente</dt>
              <dd className="text-sm font-medium text-slate-700 mt-0.5">{unit.coefficient.toFixed(4)}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* Ocupantes */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">
          Personas vinculadas
          <span className="ml-2 text-xs font-normal text-slate-400">({occupants.length})</span>
        </h3>

        {occupants.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4">Sin personas vinculadas a esta unidad</p>
        ) : (
          <div className="space-y-3">
            {occupants.map(({ user, ownership }) => (
              <div key={user.id} className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 last:border-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-slate-800">{user.name}</p>
                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${relationshipBadge[ownership.relationship_type ?? 'OWNER']}`}>
                      {relationshipLabel[ownership.relationship_type ?? 'OWNER']}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{user.email}</p>
                  {user.document_number && <p className="text-xs text-slate-400">CC {user.document_number}</p>}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-slate-400">Desde</p>
                  <p className="text-xs font-medium text-slate-600">
                    {new Date(ownership.start_date).toLocaleDateString('es-CO', { year: 'numeric', month: 'short' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Historial futuro — placeholders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 border-dashed rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-500 mb-1">Historial de reservas</h3>
          <p className="text-xs text-slate-400">Disponible al completar el Módulo 2 — Zonas Comunes.</p>
        </div>
        <div className="bg-white border border-slate-200 border-dashed rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-500 mb-1">Historial de PQRs</h3>
          <p className="text-xs text-slate-400">Disponible al completar el Módulo 3 — Sistema PQR.</p>
        </div>
      </div>
    </div>
  )
}
