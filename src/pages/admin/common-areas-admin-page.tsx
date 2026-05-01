import { useState, useEffect, useCallback } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { CommonArea, AreaBlock, FieldDefinition, ApprovalMode, ConcurrentMode } from '@/domain/types/mock-database.types'
import {
  getCommonAreas, getAreaBlocks, updateCommonAreaStatus,
  createAreaBlock, deleteAreaBlock, updateCommonArea, createCommonArea,
} from '@/services/reservations.service'
import { useAuthStore } from '@/stores/auth-store'
import Modal from '@/components/ui/modal'

export default function CommonAreasAdminPage() {
  const adminId = useAuthStore((s) => s.userId)!

  const [areas, setAreas] = useState<CommonArea[]>([])
  const [blocks, setBlocks] = useState<AreaBlock[]>([])
  const [loading, setLoading] = useState(true)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  // Block modal
  const [blockTarget, setBlockTarget] = useState<CommonArea | null>(null)
  const [blockReason, setBlockReason] = useState('')
  const [blockStart, setBlockStart] = useState('')
  const [blockEnd, setBlockEnd] = useState('')
  const [blockError, setBlockError] = useState('')
  const [blockSaving, setBlockSaving] = useState(false)

  // Custom fields modal
  const [fieldsTarget, setFieldsTarget] = useState<CommonArea | null>(null)
  const [newFieldLabel, setNewFieldLabel] = useState('')
  const [newFieldType, setNewFieldType] = useState<'text' | 'number' | 'boolean' | 'select'>('text')
  const [newFieldRequired, setNewFieldRequired] = useState(false)
  const [newFieldOptions, setNewFieldOptions] = useState('')
  const [newFieldPlaceholder, setNewFieldPlaceholder] = useState('')

  // Rules modal
  const [showRulesModal, setShowRulesModal] = useState(false)

  // Configuration panel (inline, not modal)
  const [configTarget, setConfigTarget] = useState<CommonArea | null>(null)
  const [configCapacity, setConfigCapacity] = useState(0)
  const [configRequiresDeposit, setConfigRequiresDeposit] = useState(false)
  const [configDepositAmount, setConfigDepositAmount] = useState(0)
  const [configMaxDaily, setConfigMaxDaily] = useState(1)
  const [configMaxWeekly, setConfigMaxWeekly] = useState(7)
  const [configMaxMonthly, setConfigMaxMonthly] = useState(30)
  const [configMaxConsecutive, setConfigMaxConsecutive] = useState(8)
  const [configHours, setConfigHours] = useState<CommonArea['operating_hours'] | null>(null)

  // Create area modal
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createName, setCreateName] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [createCapacity, setCreateCapacity] = useState(10)
  const [createApprovalMode, setCreateApprovalMode] = useState<ApprovalMode>('MANUAL')
  const [createConcurrentMode, setCreateConcurrentMode] = useState<ConcurrentMode>('EXCLUSIVE')
  const [createRequiresDeposit, setCreateRequiresDeposit] = useState(false)
  const [createDepositAmount, setCreateDepositAmount] = useState(0)
  const [createMaxDaily, setCreateMaxDaily] = useState(1)
  const [createMaxWeekly, setCreateMaxWeekly] = useState(7)
  const [createMaxMonthly, setCreateMaxMonthly] = useState(30)
  const [createMaxConsecutive, setCreateMaxConsecutive] = useState(8)
  const [createError, setCreateError] = useState('')
  const [createSaving, setCreateSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [a, b] = await Promise.all([getCommonAreas(), getAreaBlocks()])
    setAreas(a)
    setBlocks(b)
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  async function handleToggleStatus(area: CommonArea) {
    setTogglingId(area.id)
    await updateCommonAreaStatus(area.id, area.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE')
    setTogglingId(null)
    void load()
  }

  async function handleCreateBlock() {
    setBlockError('')
    if (!blockReason.trim()) { setBlockError('El motivo es obligatorio'); return }
    if (!blockStart || !blockEnd) { setBlockError('Las fechas son obligatorias'); return }
    if (blockStart >= blockEnd) { setBlockError('La fecha de fin debe ser posterior al inicio'); return }
    if (!blockTarget) return
    setBlockSaving(true)
    await createAreaBlock({
      area_id: blockTarget.id,
      reason: blockReason.trim(),
      start_datetime: blockStart,
      end_datetime: blockEnd,
      created_by: adminId,
    })
    setBlockSaving(false)
    setBlockTarget(null)
    setBlockReason('')
    setBlockStart('')
    setBlockEnd('')
    void load()
  }

  async function handleDeleteBlock(id: string) {
    await deleteAreaBlock(id)
    void load()
  }

  async function handleUpdateApprovalMode(area: CommonArea, mode: ApprovalMode) {
    const updatedArea = await updateCommonArea(area.id, { approval_mode: mode })
    setAreas(areas.map((a) => (a.id === area.id ? updatedArea : a)))
  }

  async function handleUpdateConcurrentMode(area: CommonArea, mode: ConcurrentMode) {
    const updatedArea = await updateCommonArea(area.id, { concurrent_mode: mode })
    setAreas(areas.map((a) => (a.id === area.id ? updatedArea : a)))
  }

  async function handleAddCustomField(area: CommonArea) {
    if (!newFieldLabel.trim()) return
    const key = newFieldLabel
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '_')
      .substring(0, 64)

    const newField: FieldDefinition = {
      key,
      label: newFieldLabel,
      type: newFieldType,
      required: newFieldRequired,
      placeholder: newFieldPlaceholder,
      ...(newFieldType === 'select' && { options: newFieldOptions.split(',').map((o) => o.trim()).filter(Boolean) }),
    }

    const updatedArea = await updateCommonArea(area.id, {
      custom_fields: [...area.custom_fields, newField],
    })
    setAreas(areas.map((a) => (a.id === area.id ? updatedArea : a)))
    setNewFieldLabel('')
    setNewFieldType('text')
    setNewFieldRequired(false)
    setNewFieldOptions('')
    setNewFieldPlaceholder('')
    setFieldsTarget(null)
  }

  async function handleDeleteCustomField(area: CommonArea, key: string) {
    const updatedArea = await updateCommonArea(area.id, {
      custom_fields: area.custom_fields.filter((f) => f.key !== key),
    })
    setAreas(areas.map((a) => (a.id === area.id ? updatedArea : a)))
  }

  function handleOpenConfig(area: CommonArea) {
    setConfigTarget(area)
    setConfigCapacity(area.capacity)
    setConfigRequiresDeposit(area.requires_deposit)
    setConfigDepositAmount(area.deposit_required)
    setConfigMaxDaily(area.max_reservations_per_unit_daily)
    setConfigMaxWeekly(area.max_reservations_per_unit_weekly)
    setConfigMaxMonthly(area.max_reservations_per_unit_monthly)
    setConfigMaxConsecutive(area.max_consecutive_hours)
    setConfigHours(area.operating_hours)
  }

  async function handleSaveConfig() {
    if (!configTarget || !configHours) return
    const updatedArea = await updateCommonArea(configTarget.id, {
      capacity: configCapacity,
      requires_deposit: configRequiresDeposit,
      deposit_required: configRequiresDeposit ? configDepositAmount : 0,
      max_reservations_per_unit_daily: configMaxDaily,
      max_reservations_per_unit_weekly: configMaxWeekly,
      max_reservations_per_unit_monthly: configMaxMonthly,
      max_consecutive_hours: configMaxConsecutive,
      operating_hours: configHours,
    })
    setAreas(areas.map((a) => (a.id === configTarget.id ? updatedArea : a)))
    setConfigTarget(null)
  }

  async function handleCreateArea() {
    setCreateError('')
    if (!createName.trim()) { setCreateError('El nombre es obligatorio'); return }
    if (createCapacity < 1) { setCreateError('La capacidad debe ser mayor a 0'); return }
    if (createRequiresDeposit && createDepositAmount < 1) { setCreateError('El depósito debe ser mayor a 0'); return }

    setCreateSaving(true)
    try {
      const newArea = await createCommonArea({
        name: createName.trim(),
        description: createDescription.trim(),
        capacity: createCapacity,
        rental_cost: 0,
        deposit_required: createRequiresDeposit ? createDepositAmount : 0,
        requires_deposit: createRequiresDeposit,
        cleanup_time_minutes: 0,
        max_reservations_per_unit_monthly: createMaxMonthly,
        max_reservations_per_unit_daily: createMaxDaily,
        max_reservations_per_unit_weekly: createMaxWeekly,
        max_consecutive_hours: createMaxConsecutive,
        approval_mode: createApprovalMode,
        concurrent_mode: createConcurrentMode,
        custom_fields: [],
        operating_hours: {
          monday: { open: '08:00', close: '18:00' },
          tuesday: { open: '08:00', close: '18:00' },
          wednesday: { open: '08:00', close: '18:00' },
          thursday: { open: '08:00', close: '18:00' },
          friday: { open: '08:00', close: '18:00' },
          saturday: { open: '09:00', close: '17:00' },
          sunday: 'CLOSED',
        },
        status: 'ACTIVE',
      })
      setAreas([...areas, newArea])
      setShowCreateModal(false)
      setCreateName('')
      setCreateDescription('')
      setCreateCapacity(10)
      setCreateApprovalMode('MANUAL')
      setCreateConcurrentMode('EXCLUSIVE')
      setCreateRequiresDeposit(false)
      setCreateDepositAmount(0)
      setCreateMaxDaily(1)
      setCreateMaxWeekly(7)
      setCreateMaxMonthly(30)
      setCreateMaxConsecutive(8)
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Error al crear la zona')
    } finally {
      setCreateSaving(false)
    }
  }

  const getBlocksForArea = (areaId: string) => blocks.filter((b) => b.area_id === areaId)

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Administración de Zonas Comunes</h2>
          <p className="text-sm text-slate-500 mt-0.5">Gestiona estados y bloqueos de mantenimiento</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          + Nueva zona
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">{[1, 2, 3].map((i) => <div key={i} className="h-32 bg-slate-100 rounded-xl animate-pulse" />)}</div>
      ) : (
        <div className={`grid gap-6 ${
          configTarget ? 'grid-cols-1 lg:grid-cols-[1fr_420px]' : 'grid-cols-1'
        }`}>
          {/* Areas List */}
          <div className="space-y-4 min-w-0">
            {areas.map((area) => {
              const areaBlocks = getBlocksForArea(area.id)
              return (
                <div
                  key={area.id}
                  className={`bg-white border rounded-xl p-5 transition-colors ${
                    configTarget?.id === area.id
                      ? 'border-blue-300 ring-1 ring-blue-200'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-slate-800">{area.name}</p>
                        <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
                          area.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {area.status === 'ACTIVE' ? 'Activa' : 'En mantenimiento'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-400 mt-0.5">
                        Cap. {area.capacity} personas · Depósito {area.requires_deposit ? `$${area.deposit_required.toLocaleString('es-CO')}` : 'No'}
                        {' · '}Máx: {area.max_reservations_per_unit_daily}/día, {area.max_reservations_per_unit_weekly}/sem, {area.max_reservations_per_unit_monthly}/mes
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0 flex-wrap justify-end">
                      <button
                        onClick={() => {
                          if (configTarget?.id === area.id) setConfigTarget(null)
                          else handleOpenConfig(area)
                        }}
                        className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
                          configTarget?.id === area.id
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Config
                      </button>
                      <button
                        onClick={() => setShowRulesModal(true)}
                        className="px-2.5 py-1 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                        title="Configurar reglas automáticas"
                      >
                        Reglas
                      </button>
                      <button
                        onClick={() => { setFieldsTarget(area) }}
                        className="px-2.5 py-1 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        Campos
                      </button>
                      <button
                        onClick={() => { setBlockTarget(area); setBlockReason(''); setBlockStart(''); setBlockEnd(''); setBlockError('') }}
                        className="px-2.5 py-1 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        + Bloqueo
                      </button>
                      <button
                        onClick={() => void handleToggleStatus(area)}
                        disabled={togglingId === area.id}
                        className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors disabled:opacity-50 ${
                          area.status === 'ACTIVE'
                            ? 'bg-amber-500 text-white hover:bg-amber-600'
                            : 'bg-green-600 text-white hover:bg-green-700'
                        }`}
                      >
                        {togglingId === area.id ? '...' : area.status === 'ACTIVE' ? 'Mantto' : 'Activar'}
                      </button>
                    </div>
                  </div>

                  {/* Approval & Concurrent modes */}
                  <div className="bg-slate-50 rounded-lg p-4 mb-4 space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1.5">
                          Aprobación
                        </label>
                        <div className="flex gap-2">
                          {['AUTO', 'MANUAL'].map((mode) => (
                            <button
                              key={mode}
                              onClick={() => void handleUpdateApprovalMode(area, mode as ApprovalMode)}
                              disabled={area.requires_deposit && mode === 'AUTO'}
                              title={area.requires_deposit && mode === 'AUTO' ? 'No disponible: el área requiere depósito' : ''}
                              className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                                area.approval_mode === mode
                                  ? 'bg-blue-600 text-white'
                                  : area.requires_deposit && mode === 'AUTO'
                                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                  : 'bg-white border border-slate-300 text-slate-700 hover:border-blue-300'
                              }`}
                            >
                              {mode === 'AUTO' ? 'Auto' : 'Manual'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1.5">
                          Reservas simultáneas
                        </label>
                        <select
                          value={area.concurrent_mode}
                          onChange={(e) => void handleUpdateConcurrentMode(area, e.target.value as ConcurrentMode)}
                          className="w-full px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="EXCLUSIVE">Exclusivo</option>
                          <option value="SHARED">Compartido</option>
                          <option value="SHARED_CAPPED">Compartido c/tope</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {areaBlocks.length > 0 && (
                    <div className="border-t border-slate-100 pt-3 space-y-2">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Bloqueos activos</p>
                      {areaBlocks.map((b) => (
                        <div key={b.id} className="flex items-center justify-between gap-3 bg-amber-50 px-3 py-2 rounded-lg">
                          <div className="min-w-0">
                            <p className="text-sm text-slate-700 font-medium">{b.reason}</p>
                            <p className="text-xs text-slate-500 capitalize">
                              {format(new Date(b.start_datetime), "d MMM yyyy HH:mm", { locale: es })} →{' '}
                              {format(new Date(b.end_datetime), "d MMM yyyy HH:mm", { locale: es })}
                            </p>
                          </div>
                          <button
                            onClick={() => void handleDeleteBlock(b.id)}
                            className="text-xs text-red-500 hover:text-red-700 shrink-0 px-2 py-1 rounded hover:bg-red-50"
                          >
                            Eliminar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Configuration Panel (Inline) */}
          {configTarget && configHours && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-6 lg:self-start lg:max-h-[calc(100vh-112px)] flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b shrink-0">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{configTarget.name}</p>
                  <p className="text-xs text-slate-400">Configuración</p>
                </div>
                <button
                  onClick={() => setConfigTarget(null)}
                  className="text-slate-400 hover:text-slate-600 text-2xl leading-none w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors"
                >
                  ×
                </button>
              </div>

              {/* Body (Scrollable) */}
              <div className="overflow-y-auto flex-1 px-5 py-4 space-y-4 max-h-[calc(100vh-220px)]">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Capacidad (personas) *</label>
                    <input
                      type="number"
                      min="1"
                      value={configCapacity}
                      onChange={(e) => setConfigCapacity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Requiere depósito</label>
                    <label className="flex items-center gap-2 h-10">
                      <input
                        type="checkbox"
                        checked={configRequiresDeposit}
                        onChange={(e) => setConfigRequiresDeposit(e.target.checked)}
                        className="w-4 h-4 rounded"
                      />
                      <span className="text-xs text-slate-700">Sí</span>
                    </label>
                  </div>
                </div>

                {configRequiresDeposit && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Monto depósito (COP) *</label>
                    <input
                      type="number"
                      min="0"
                      step="10000"
                      value={configDepositAmount}
                      onChange={(e) => setConfigDepositAmount(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                <div className="border-t border-slate-200 pt-3">
                  <p className="text-xs font-semibold text-slate-700 mb-2">Límites por propietario</p>
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Por día</label>
                      <input
                        type="number"
                        min="1"
                        value={configMaxDaily}
                        onChange={(e) => setConfigMaxDaily(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Por semana</label>
                      <input
                        type="number"
                        min="1"
                        value={configMaxWeekly}
                        onChange={(e) => setConfigMaxWeekly(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Por mes</label>
                      <input
                        type="number"
                        min="1"
                        value={configMaxMonthly}
                        onChange={(e) => setConfigMaxMonthly(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Máx. horas consecutivas</label>
                      <input
                        type="number"
                        min="1"
                        value={configMaxConsecutive}
                        onChange={(e) => setConfigMaxConsecutive(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <p className="text-xs font-semibold text-slate-700 mb-2">Horarios operativos</p>
                  <div className="space-y-2">
                    {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const).map((day) => {
                      const dayLabel = {
                        monday: 'Lunes',
                        tuesday: 'Martes',
                        wednesday: 'Miércoles',
                        thursday: 'Jueves',
                        friday: 'Viernes',
                        saturday: 'Sábado',
                        sunday: 'Domingo',
                      }[day]

                      const dayHours = configHours[day]
                      const isClosed = dayHours === 'CLOSED'

                      return (
                        <div key={day} className="bg-slate-50 p-3 rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-medium text-slate-700">{dayLabel}</label>
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={!isClosed}
                                onChange={(e) => {
                                  setConfigHours({
                                    ...configHours,
                                    [day]: e.target.checked ? { open: '08:00', close: '18:00' } : 'CLOSED',
                                  })
                                }}
                                className="w-4 h-4 rounded"
                              />
                              <span className="text-xs text-slate-600">Abierto</span>
                            </label>
                          </div>
                          {!isClosed && (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-xs text-slate-600 mb-1">Abre</label>
                                <input
                                  type="time"
                                  value={dayHours !== 'CLOSED' ? dayHours.open : '08:00'}
                                  onChange={(e) => {
                                    if (dayHours !== 'CLOSED') {
                                      setConfigHours({
                                        ...configHours,
                                        [day]: { ...dayHours, open: e.target.value },
                                      })
                                    }
                                  }}
                                  className="w-full px-2 py-1 border border-slate-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-slate-600 mb-1">Cierra</label>
                                <input
                                  type="time"
                                  value={dayHours !== 'CLOSED' ? dayHours.close : '18:00'}
                                  onChange={(e) => {
                                    if (dayHours !== 'CLOSED') {
                                      setConfigHours({
                                        ...configHours,
                                        [day]: { ...dayHours, close: e.target.value },
                                      })
                                    }
                                  }}
                                  className="w-full px-2 py-1 border border-slate-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t px-5 py-4 shrink-0 flex gap-3">
                <button
                  onClick={() => setConfigTarget(null)}
                  className="flex-1 py-2 border border-slate-300 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => void handleSaveConfig()}
                  className="flex-1 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700"
                >
                  Guardar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Block Modal */}
      <Modal
        open={blockTarget !== null}
        title={`Bloqueo: ${blockTarget?.name ?? ''}`}
        onClose={() => setBlockTarget(null)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Motivo *</label>
            <input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Ej. Mantenimiento de ventilación"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Inicio *</label>
              <input
                type="datetime-local"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Fin *</label>
              <input
                type="datetime-local"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          {blockError && <p className="text-red-500 text-sm">{blockError}</p>}
          <div className="flex gap-3">
            <button onClick={() => setBlockTarget(null)} className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50">
              Cancelar
            </button>
            <button
              onClick={() => void handleCreateBlock()}
              disabled={blockSaving}
              className="flex-1 py-2 bg-amber-500 text-white text-sm font-medium rounded-lg hover:bg-amber-600 disabled:opacity-50"
            >
              {blockSaving ? 'Guardando...' : 'Crear bloqueo'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Custom Fields Modal */}
      <Modal
        open={fieldsTarget !== null}
        title={`Campos adicionales: ${fieldsTarget?.name ?? ''}`}
        onClose={() => setFieldsTarget(null)}
      >
        <div className="space-y-4">
          {fieldsTarget?.custom_fields.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">Sin campos personalizados</p>
          ) : (
            <div className="space-y-2">
              {fieldsTarget?.custom_fields.map((field) => (
                <div key={field.key} className="flex items-start justify-between gap-3 bg-slate-50 px-3 py-2 rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-700 font-medium">{field.label}</p>
                    <p className="text-xs text-slate-500">
                      {field.type} {field.required && '(requerido)'}
                    </p>
                  </div>
                  <button
                    onClick={() => fieldsTarget && void handleDeleteCustomField(fieldsTarget, field.key)}
                    className="text-xs text-red-500 hover:text-red-700 shrink-0 px-2 py-1 rounded hover:bg-red-50"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-slate-200 pt-4">
            <p className="text-sm font-semibold text-slate-800 mb-3">Agregar campo</p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nombre del campo *</label>
                <input
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  placeholder="Ej. Número de casillero"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tipo *</label>
                  <select
                    value={newFieldType}
                    onChange={(e) => setNewFieldType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="text">Texto</option>
                    <option value="number">Número</option>
                    <option value="boolean">Sí/No</option>
                    <option value="select">Selección</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Requerido</label>
                  <label className="flex items-center gap-2 h-10">
                    <input
                      type="checkbox"
                      checked={newFieldRequired}
                      onChange={(e) => setNewFieldRequired(e.target.checked)}
                      className="w-4 h-4 rounded"
                    />
                    <span className="text-xs text-slate-700">Sí</span>
                  </label>
                </div>
              </div>
              {newFieldType === 'select' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Opciones (separadas por coma)</label>
                  <input
                    value={newFieldOptions}
                    onChange={(e) => setNewFieldOptions(e.target.value)}
                    placeholder="Opción 1, Opción 2, Opción 3"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
              {['text', 'number'].includes(newFieldType) && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Placeholder (opcional)</label>
                  <input
                    value={newFieldPlaceholder}
                    onChange={(e) => setNewFieldPlaceholder(e.target.value)}
                    placeholder="Ej. Ingresa el número..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => setFieldsTarget(null)}
                  className="flex-1 py-2 border border-slate-300 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50"
                >
                  Cerrar
                </button>
                <button
                  onClick={() => fieldsTarget && void handleAddCustomField(fieldsTarget)}
                  disabled={!newFieldLabel.trim()}
                  className="flex-1 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  Agregar
                </button>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      {/* Rules Modal */}
      <Modal
        open={showRulesModal}
        title="Reglas y políticas"
        onClose={() => setShowRulesModal(false)}
      >
        <div className="text-center py-6">
          <p className="text-slate-600 text-sm mb-4">
            Próximamente — permitirá configurar condiciones automáticas como solvencia, sanciones activas, etc.
          </p>
          <button
            onClick={() => setShowRulesModal(false)}
            className="w-full py-2 bg-slate-200 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-300"
          >
            Cerrar
          </button>
        </div>
      </Modal>

      {/* Create Area Modal */}
      <Modal
        open={showCreateModal}
        title="Nueva zona común"
        size="lg"
        onClose={() => setShowCreateModal(false)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nombre *</label>
            <input
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              placeholder="Ej. Piscina, Salón de yoga"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Descripción</label>
            <textarea
              value={createDescription}
              onChange={(e) => setCreateDescription(e.target.value)}
              placeholder="Detalles sobre la zona..."
              rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Capacidad (personas) *</label>
              <input
                type="number"
                min="1"
                value={createCapacity}
                onChange={(e) => setCreateCapacity(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Requiere depósito</label>
              <label className="flex items-center gap-2 h-10">
                <input
                  type="checkbox"
                  checked={createRequiresDeposit}
                  onChange={(e) => setCreateRequiresDeposit(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span className="text-xs text-slate-700">Sí</span>
              </label>
            </div>
          </div>

          {createRequiresDeposit && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Monto depósito (COP) *</label>
              <input
                type="number"
                min="0"
                step="10000"
                value={createDepositAmount}
                onChange={(e) => setCreateDepositAmount(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Aprobación</label>
              <select
                value={createApprovalMode}
                onChange={(e) => setCreateApprovalMode(e.target.value as ApprovalMode)}
                disabled={createRequiresDeposit}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:opacity-50"
              >
                <option value="AUTO">Automática</option>
                <option value="MANUAL">Manual</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reservas simultáneas</label>
              <select
                value={createConcurrentMode}
                onChange={(e) => setCreateConcurrentMode(e.target.value as ConcurrentMode)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="EXCLUSIVE">Exclusivo</option>
                <option value="SHARED">Compartido</option>
                <option value="SHARED_CAPPED">Compartido c/tope</option>
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <p className="text-xs font-semibold text-slate-700 mb-2">Límites por propietario</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Por día</label>
                <input
                  type="number"
                  min="1"
                  value={createMaxDaily}
                  onChange={(e) => setCreateMaxDaily(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Por semana</label>
                <input
                  type="number"
                  min="1"
                  value={createMaxWeekly}
                  onChange={(e) => setCreateMaxWeekly(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Por mes</label>
                <input
                  type="number"
                  min="1"
                  value={createMaxMonthly}
                  onChange={(e) => setCreateMaxMonthly(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Máx. horas consecutivas</label>
                <input
                  type="number"
                  min="1"
                  value={createMaxConsecutive}
                  onChange={(e) => setCreateMaxConsecutive(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {createError && <p className="text-red-500 text-xs bg-red-50 px-3 py-2 rounded">{createError}</p>}

          <div className="flex gap-3">
            <button
              onClick={() => setShowCreateModal(false)}
              className="flex-1 py-2 border border-slate-300 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              onClick={() => void handleCreateArea()}
              disabled={createSaving}
              className="flex-1 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {createSaving ? 'Creando...' : 'Crear zona'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
