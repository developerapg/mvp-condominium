import { useState, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Building, Unit } from '@/domain/types/domain.types'
import { getBuildings, getUnits, createUnit, deleteUnit } from '@/services/core.service'
import Modal from '@/components/ui/modal'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { ViewSwitcher, type ViewMode } from '@/components/ui/view-switcher'
import { useDefaultViewMode } from '@/hooks/use-default-view-mode'
import FabButton from '@/components/ui/fab-button'

const schema = z.object({
  building_id: z.string().min(1, 'Selecciona un edificio'),
  identifier: z.string().min(1, 'Requerido').max(10, 'Máximo 10 caracteres'),
  type: z.enum(['APARTMENT', 'PARKING', 'STORAGE']),
  area_m2: z.coerce.number().positive('Debe ser positivo').optional().or(z.literal('')),
  coefficient: z.coerce.number().min(0).max(1, 'Entre 0 y 1').optional().or(z.literal('')),
})
type FormData = z.infer<typeof schema>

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
const typeBorder: Record<Unit['type'], string> = {
  APARTMENT: 'border-l-blue-400',
  PARKING: 'border-l-slate-400',
  STORAGE: 'border-l-amber-400',
}

function buildFullName(buildingName: string, type: Unit['type'], identifier: string) {
  return `${buildingName} - ${typeLabel[type]} ${identifier}`
}

export default function UnitsPage() {
  const navigate = useNavigate()
  const [buildings, setBuildings] = useState<Building[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [filterBuildingId, setFilterBuildingId] = useState<string>('all')
  const defaultMode = useDefaultViewMode()
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode)
  const [filterQuery, setFilterQuery] = useState('')
  const [actionError, setActionError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [b, u] = await Promise.all([getBuildings(), getUnits()])
      setBuildings(b)
      setUnits(u)
    } catch {
      // continuar con listas vacías
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'APARTMENT' },
  })

  const watchedBuildingId = watch('building_id')
  const watchedType = watch('type')
  const watchedIdentifier = watch('identifier')
  const selectedBuilding = buildings.find((b) => b.id === watchedBuildingId)
  const previewName = selectedBuilding && watchedIdentifier
    ? buildFullName(selectedBuilding.name, watchedType, watchedIdentifier)
    : ''

  async function onSubmit(data: FormData) {
    const building = buildings.find((b) => b.id === data.building_id)
    if (!building) return
    await createUnit({
      building_id: data.building_id,
      identifier: data.identifier,
      full_name: buildFullName(building.name, data.type, data.identifier),
      type: data.type,
      area_m2: data.area_m2 === '' ? undefined : (data.area_m2 as number | undefined),
      coefficient: data.coefficient === '' ? undefined : (data.coefficient as number | undefined),
    })
    reset()
    setModalOpen(false)
    void load()
  }

  async function handleDelete(id: string) {
    setActionError('')
    setDeletingId(id)
    try {
      await deleteUnit(id)
      void load()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al eliminar la unidad.')
    } finally {
      setDeletingId(null)
    }
  }

  const getBuildingName = (id: string) => buildings.find((b) => b.id === id)?.name ?? '—'

  const byBuilding = filterBuildingId === 'all' ? units : units.filter((u) => u.building_id === filterBuildingId)
  const filteredUnits = filterQuery
    ? byBuilding.filter((u) =>
        u.full_name.toLowerCase().includes(filterQuery.toLowerCase()) ||
        u.id.toLowerCase().includes(filterQuery.toLowerCase()) ||
        getBuildingName(u.building_id).toLowerCase().includes(filterQuery.toLowerCase())
      )
    : byBuilding

  const columns: ColumnDef<Unit>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (u) => (
        <button
          onClick={() => navigate(`/app/core/units/${u.id}`)}
          className="font-mono text-xs text-blue-600 hover:underline"
        >
          {u.id}
        </button>
      ),
    },
    {
      key: 'full_name',
      header: 'Unidad',
      sortable: true,
      render: (u) => <span className="font-medium text-slate-800">{u.full_name}</span>,
    },
    {
      key: 'building_id',
      header: 'Edificio',
      sortable: true,
      render: (u) => <span className="text-slate-500">{getBuildingName(u.building_id)}</span>,
    },
    {
      key: 'type',
      header: 'Tipo',
      sortable: true,
      render: (u) => (
        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${typeBadge[u.type]}`}>
          {typeLabel[u.type]}
        </span>
      ),
    },
    {
      key: 'area_m2',
      header: 'Área m²',
      render: (u) => <span className="text-slate-500">{u.area_m2 != null ? u.area_m2 : '—'}</span>,
      className: 'text-right',
    },
    {
      key: 'coefficient',
      header: 'Coef.',
      render: (u) => <span className="text-slate-500">{u.coefficient != null ? u.coefficient.toFixed(4) : '—'}</span>,
      className: 'text-right',
    },
    {
      key: 'actions',
      header: '',
      render: (u) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => navigate(`/app/core/units/${u.id}`)}
            className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
            title="Ver detalle"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </button>
          <button
            onClick={() => void handleDelete(u.id)}
            disabled={deletingId === u.id}
            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
            title="Eliminar"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      ),
      className: 'w-20',
    },
  ]

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Unidades</h2>
          <p className="text-sm text-slate-500 mt-0.5">Apartamentos, parqueaderos y depósitos</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input type="text" value={filterQuery} onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Buscar..." className="pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg w-36 sm:w-48 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
          </div>
          <ViewSwitcher value={viewMode} onChange={setViewMode} modes={['table', 'cards']} />
        </div>
      </div>

      {actionError && (
        <p className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{actionError}</p>
      )}

      {/* Building filter tabs */}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setFilterBuildingId('all')}
          className={`shrink-0 px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
            filterBuildingId === 'all' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Todos ({units.length})
        </button>
        {buildings.map((b) => (
          <button
            key={b.id}
            onClick={() => setFilterBuildingId(b.id)}
            className={`shrink-0 px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
              filterBuildingId === b.id ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {b.name} ({units.filter((u) => u.building_id === b.id).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-14 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      ) : viewMode === 'table' ? (
        <DataTable
          data={filteredUnits}
          columns={columns}
          rowKey={(u) => u.id}
          externalFilter
          emptyMessage="No hay unidades registradas."
        />
      ) : (
        filteredUnits.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <p className="text-lg">No hay unidades registradas</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUnits.map((u) => (
              <div
                key={u.id}
                className={`bg-white border border-slate-200 border-l-4 ${typeBorder[u.type]} rounded-xl p-4 shadow-sm`}
              >
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <button
                      onClick={() => navigate(`/app/core/units/${u.id}`)}
                      className="font-semibold text-slate-800 hover:text-blue-600 transition-colors text-left truncate block max-w-full"
                    >
                      {u.full_name}
                    </button>
                    <p className="font-mono text-xs text-slate-400 mt-0.5">{u.id}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <button
                      onClick={() => navigate(`/app/core/units/${u.id}`)}
                      className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
                      title="Ver detalle"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => void handleDelete(u.id)}
                      disabled={deletingId === u.id}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
                      title="Eliminar"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${typeBadge[u.type]}`}>
                    {typeLabel[u.type]}
                  </span>
                  <span className="text-xs text-slate-400">
                    {u.area_m2 != null ? `${u.area_m2} m²` : ''}
                    {u.area_m2 != null && u.coefficient != null ? ' · ' : ''}
                    {u.coefficient != null ? `coef. ${u.coefficient.toFixed(4)}` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      <Modal open={modalOpen} title="Nueva unidad" onClose={() => { setModalOpen(false); reset() }}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Edificio</label>
            <select
              {...register('building_id')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Selecciona un edificio</option>
              {buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            {errors.building_id && <p className="text-red-500 text-xs mt-1">{errors.building_id.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
              <select
                {...register('type')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="APARTMENT">Apartamento</option>
                <option value="PARKING">Parqueadero</option>
                <option value="STORAGE">Depósito</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Identificador</label>
              <input
                {...register('identifier')}
                placeholder="101, P-01, D-02"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.identifier && <p className="text-red-500 text-xs mt-1">{errors.identifier.message}</p>}
            </div>
          </div>
          {previewName && (
            <p className="text-xs text-slate-400 bg-slate-50 px-3 py-2 rounded-lg">
              Nombre: <span className="font-medium text-slate-600">{previewName}</span>
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Área m² <span className="text-slate-400 font-normal">(opcional)</span>
              </label>
              <input {...register('area_m2')} type="number" step="0.01" placeholder="65.5"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Coeficiente <span className="text-slate-400 font-normal">(opcional)</span>
              </label>
              <input {...register('coefficient')} type="number" step="0.0001" placeholder="0.0245"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              {errors.coefficient && <p className="text-red-500 text-xs mt-1">{errors.coefficient.message}</p>}
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => { setModalOpen(false); reset() }}
              className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting}
              className="flex-1 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {isSubmitting ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
      <FabButton onClick={() => setModalOpen(true)} label="Nueva unidad" />
    </div>
  )
}
