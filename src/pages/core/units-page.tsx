import { useState, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Building, Unit } from '@/domain/types/mock-database.types'
import { getBuildings, getUnits, createUnit, deleteUnit } from '@/services/core.service'
import Modal from '@/components/ui/modal'

const schema = z.object({
  building_id: z.string().min(1, 'Selecciona un edificio'),
  identifier: z.string().min(1, 'Requerido').max(10, 'Máximo 10 caracteres'),
  type: z.enum(['APARTMENT', 'PARKING', 'STORAGE']),
  area_m2: z.coerce.number().positive('Debe ser positivo').optional().or(z.literal('')),
  coefficient: z.coerce
    .number()
    .min(0)
    .max(1, 'Debe estar entre 0 y 1')
    .optional()
    .or(z.literal('')),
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

  const load = useCallback(async () => {
    setLoading(true)
    const [b, u] = await Promise.all([getBuildings(), getUnits()])
    setBuildings(b)
    setUnits(u)
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'APARTMENT' },
  })

  const watchedBuildingId = watch('building_id')
  const watchedType = watch('type')
  const watchedIdentifier = watch('identifier')

  const selectedBuilding = buildings.find((b) => b.id === watchedBuildingId)
  const previewName =
    selectedBuilding && watchedIdentifier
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
    setDeletingId(id)
    await deleteUnit(id)
    setDeletingId(null)
    void load()
  }

  const filteredUnits =
    filterBuildingId === 'all'
      ? units
      : units.filter((u) => u.building_id === filterBuildingId)

  const getBuildingName = (id: string) => buildings.find((b) => b.id === id)?.name ?? '—'

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Unidades</h2>
          <p className="text-sm text-slate-500 mt-0.5">Apartamentos, parqueaderos y depósitos</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          + Nueva unidad
        </button>
      </div>

      {/* Filter */}
      <div className="mb-4 flex gap-2 flex-wrap">
        <button
          onClick={() => setFilterBuildingId('all')}
          className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
            filterBuildingId === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Todos ({units.length})
        </button>
        {buildings.map((b) => (
          <button
            key={b.id}
            onClick={() => setFilterBuildingId(b.id)}
            className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
              filterBuildingId === b.id
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {b.name} ({units.filter((u) => u.building_id === b.id).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredUnits.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">No hay unidades registradas</p>
          <p className="text-sm mt-1">Agrega la primera con el botón de arriba</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="text-left px-4 py-3 font-medium text-slate-500">Unidad</th>
                <th className="text-left px-4 py-3 font-medium text-slate-500">Edificio</th>
                <th className="text-left px-4 py-3 font-medium text-slate-500">Tipo</th>
                <th className="text-right px-4 py-3 font-medium text-slate-500">Área m²</th>
                <th className="text-right px-4 py-3 font-medium text-slate-500">Coef.</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUnits.map((unit) => (
                <tr key={unit.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-800">{unit.full_name}</td>
                  <td className="px-4 py-3 text-slate-500">{getBuildingName(unit.building_id)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 text-xs font-medium rounded-full ${typeBadge[unit.type]}`}
                    >
                      {typeLabel[unit.type]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-500">
                    {unit.area_m2 != null ? `${unit.area_m2}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-500">
                    {unit.coefficient != null ? unit.coefficient.toFixed(4) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => navigate(`/app/core/units/${unit.id}`)}
                        className="text-xs text-blue-600 hover:text-blue-800 transition-colors px-2 py-1 rounded hover:bg-blue-50"
                      >
                        Ver detalle
                      </button>
                      <button
                        onClick={() => void handleDelete(unit.id)}
                        disabled={deletingId === unit.id}
                        className="text-xs text-red-500 hover:text-red-700 disabled:opacity-40 transition-colors px-2 py-1 rounded hover:bg-red-50"
                      >
                        {deletingId === unit.id ? '...' : 'Eliminar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Nueva unidad"
        onClose={() => { setModalOpen(false); reset() }}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Edificio</label>
            <select
              {...register('building_id')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Selecciona un edificio</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            {errors.building_id && (
              <p className="text-red-500 text-xs mt-1">{errors.building_id.message}</p>
            )}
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
              {errors.identifier && (
                <p className="text-red-500 text-xs mt-1">{errors.identifier.message}</p>
              )}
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
              <input
                {...register('area_m2')}
                type="number"
                step="0.01"
                placeholder="65.5"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Coeficiente <span className="text-slate-400 font-normal">(opcional)</span>
              </label>
              <input
                {...register('coefficient')}
                type="number"
                step="0.0001"
                placeholder="0.0245"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.coefficient && (
                <p className="text-red-500 text-xs mt-1">{errors.coefficient.message}</p>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => { setModalOpen(false); reset() }}
              className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
