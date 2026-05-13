import { useState, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Building, Unit } from '@/domain/types/domain.types'
import { getBuildings, createBuilding, deleteBuilding, getUnits } from '@/services/core.service'
import Modal from '@/components/ui/modal'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { ViewSwitcher, type ViewMode } from '@/components/ui/view-switcher'
import { useDefaultViewMode } from '@/hooks/use-default-view-mode'
import FabButton from '@/components/ui/fab-button'

const schema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres'),
  type: z.enum(['TOWER', 'BLOCK']),
})
type FormData = z.infer<typeof schema>

const typeLabelMap: Record<Building['type'], string> = { TOWER: 'Torre', BLOCK: 'Bloque' }
const typeBadge: Record<Building['type'], string> = {
  TOWER: 'bg-indigo-100 text-indigo-700',
  BLOCK: 'bg-teal-100 text-teal-700',
}
const typeBorder: Record<Building['type'], string> = {
  TOWER: 'border-l-indigo-400',
  BLOCK: 'border-l-teal-400',
}

export default function BuildingsPage() {
  const [buildings, setBuildings] = useState<Building[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const defaultMode = useDefaultViewMode()
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode)
  const [filterQuery, setFilterQuery] = useState('')
  const [actionError, setActionError] = useState('')

  const filteredBuildings = filterQuery
    ? buildings.filter((b) => b.name.toLowerCase().includes(filterQuery.toLowerCase()) || b.id.toLowerCase().includes(filterQuery.toLowerCase()))
    : buildings

  const load = useCallback(async () => {
    setLoading(true)
    const [b, u] = await Promise.all([getBuildings(), getUnits()])
    setBuildings(b)
    setUnits(u)
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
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
    if (hasUnits) { setActionError('No se puede eliminar: el edificio tiene unidades vinculadas.'); return }
    setActionError('')
    setDeletingId(id)
    try {
      await deleteBuilding(id)
      void load()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al eliminar el edificio.')
    } finally {
      setDeletingId(null)
    }
  }

  const columns: ColumnDef<Building>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (b) => <span className="font-mono text-xs text-slate-500">{b.id}</span>,
    },
    {
      key: 'name',
      header: 'Nombre',
      sortable: true,
      render: (b) => <span className="font-medium text-slate-800">{b.name}</span>,
    },
    {
      key: 'type',
      header: 'Tipo',
      sortable: true,
      render: (b) => (
        <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${typeBadge[b.type]}`}>
          {typeLabelMap[b.type]}
        </span>
      ),
    },
    {
      key: 'units',
      header: 'Unidades',
      render: (b) => {
        const count = units.filter((u) => u.building_id === b.id).length
        return <span className="text-sm text-slate-600">{count}</span>
      },
    },
    {
      key: 'actions',
      header: '',
      render: (b) => (
        <button
          onClick={() => void handleDelete(b.id)}
          disabled={deletingId === b.id}
          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
          title="Eliminar"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      ),
      className: 'w-12 text-right',
    },
  ]

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Torres y Bloques</h2>
          <p className="text-sm text-slate-500 mt-0.5">Estructura física del condominio</p>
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

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      ) : viewMode === 'table' ? (
        <DataTable
          data={filteredBuildings}
          columns={columns}
          rowKey={(b) => b.id}
          externalFilter
          emptyMessage="No hay edificios registrados."
        />
      ) : filteredBuildings.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">No hay edificios registrados</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBuildings.map((b) => {
            const unitCount = units.filter((u) => u.building_id === b.id).length
            return (
              <div key={b.id} className={`bg-white border border-slate-200 border-l-4 ${typeBorder[b.type]} rounded-xl p-4 shadow-sm`}>
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{b.name}</p>
                    <p className="font-mono text-xs text-slate-400 mt-0.5">{b.id}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    <button onClick={() => void handleDelete(b.id)} disabled={deletingId === b.id}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors" title="Eliminar">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${typeBadge[b.type]}`}>{typeLabelMap[b.type]}</span>
                  <span className="text-xs text-slate-500">{unitCount} {unitCount === 1 ? 'unidad' : 'unidades'}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} title="Nueva torre o bloque" onClose={() => { setModalOpen(false); reset() }}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
            <input
              {...register('name')}
              placeholder="ej. Torre A, Bloque Norte"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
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
      <FabButton onClick={() => setModalOpen(true)} label="Nueva torre o bloque" />
    </div>
  )
}
