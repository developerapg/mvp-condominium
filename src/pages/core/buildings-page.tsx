import { useState, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Building, Unit } from '@/domain/types/mock-database.types'
import { getBuildings, createBuilding, deleteBuilding, getUnits } from '@/services/core.service'
import Modal from '@/components/ui/modal'

const schema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres'),
  type: z.enum(['TOWER', 'BLOCK']),
})
type FormData = z.infer<typeof schema>

const typeLabelMap: Record<Building['type'], string> = {
  TOWER: 'Torre',
  BLOCK: 'Bloque',
}

const typeBadge: Record<Building['type'], string> = {
  TOWER: 'bg-indigo-100 text-indigo-700',
  BLOCK: 'bg-teal-100 text-teal-700',
}

export default function BuildingsPage() {
  const [buildings, setBuildings] = useState<Building[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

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
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'TOWER' },
  })

  async function onSubmit(data: FormData) {
    await createBuilding(data)
    reset()
    setModalOpen(false)
    void load()
  }

  async function handleDelete(id: string) {
    const hasUnits = units.some((u) => u.building_id === id)
    if (hasUnits) {
      alert('No se puede eliminar: el edificio tiene unidades vinculadas.')
      return
    }
    setDeletingId(id)
    await deleteBuilding(id)
    setDeletingId(null)
    void load()
  }

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Torres y Bloques</h2>
          <p className="text-sm text-slate-500 mt-0.5">Estructura física del condominio</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          + Nueva torre o bloque
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : buildings.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">No hay edificios registrados</p>
          <p className="text-sm mt-1">Crea el primero con el botón de arriba</p>
        </div>
      ) : (
        <div className="space-y-3">
          {buildings.map((building) => {
            const unitCount = units.filter((u) => u.building_id === building.id).length
            return (
              <div
                key={building.id}
                className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-5 py-4"
              >
                <div className="flex items-center gap-4">
                  <div>
                    <p className="font-medium text-slate-800">{building.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {unitCount} {unitCount === 1 ? 'unidad' : 'unidades'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${typeBadge[building.type]}`}
                  >
                    {typeLabelMap[building.type]}
                  </span>
                </div>
                <button
                  onClick={() => void handleDelete(building.id)}
                  disabled={deletingId === building.id}
                  className="text-sm text-red-500 hover:text-red-700 disabled:opacity-40 transition-colors px-3 py-1.5 rounded-lg hover:bg-red-50"
                >
                  {deletingId === building.id ? 'Eliminando...' : 'Eliminar'}
                </button>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Nueva torre o bloque"
        onClose={() => { setModalOpen(false); reset() }}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
            <input
              {...register('name')}
              placeholder="ej. Torre A, Bloque Norte"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.name && (
              <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
            <select
              {...register('type')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="TOWER">Torre</option>
              <option value="BLOCK">Bloque</option>
            </select>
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
