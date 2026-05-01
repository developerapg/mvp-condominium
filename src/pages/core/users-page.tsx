import { useState, useEffect, useCallback } from 'react'
import type { Ownership, Unit, RelationshipType } from '@/domain/types/mock-database.types'
import type { SafeUser } from '@/services/auth.service'
import { getUsers, getOwnerships, getUnits, activateUser } from '@/services/core.service'
import Modal from '@/components/ui/modal'

const roleBadge: Record<string, string> = {
  ADMIN: 'bg-purple-100 text-purple-700',
  OWNER: 'bg-green-100 text-green-700',
}

const roleLabel: Record<string, string> = {
  ADMIN: 'Administrador',
  OWNER: 'Propietario',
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

const declaredTypeLabel: Record<RelationshipType, string> = {
  OWNER: 'Se declara propietario',
  TENANT: 'Se declara arrendatario',
  RESIDENT: 'Se declara residente',
}

type Tab = 'active' | 'pending'

interface UnitAssignment {
  unitId: string
  relationshipType: RelationshipType
}

export default function UsersPage() {
  const [users, setUsers] = useState<SafeUser[]>([])
  const [ownerships, setOwnerships] = useState<Ownership[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('active')

  const [approving, setApproving] = useState<SafeUser | null>(null)
  const [unitSearch, setUnitSearch] = useState('')
  const [assignments, setAssignments] = useState<UnitAssignment[]>([])
  const [approvalLoading, setApprovalLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [u, o, un] = await Promise.all([getUsers(), getOwnerships(), getUnits()])
    setUsers(u)
    setOwnerships(o)
    setUnits(un)
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  function getUnitsForUser(userId: string): { unit: Unit; ownership: Ownership }[] {
    return ownerships
      .filter((o) => o.user_id === userId && o.status === 'ACTIVE')
      .map((o) => ({ unit: units.find((u) => u.id === o.unit_id)!, ownership: o }))
      .filter((x) => x.unit)
  }

  function toggleUnit(unitId: string) {
    setAssignments((prev) =>
      prev.some((a) => a.unitId === unitId)
        ? prev.filter((a) => a.unitId !== unitId)
        : [...prev, { unitId, relationshipType: approving?.self_declared_type ?? 'OWNER' }],
    )
  }

  function setRelationship(unitId: string, relationshipType: RelationshipType) {
    setAssignments((prev) =>
      prev.map((a) => (a.unitId === unitId ? { ...a, relationshipType } : a)),
    )
  }

  function openApproval(user: SafeUser) {
    setApproving(user)
    setUnitSearch('')
    setAssignments([])
  }

  async function handleApprove() {
    if (!approving) return
    setApprovalLoading(true)
    await activateUser(approving.id, assignments)
    setApprovalLoading(false)
    setApproving(null)
    void load()
  }

  const filteredUnits = units.filter((u) =>
    u.full_name.toLowerCase().includes(unitSearch.toLowerCase()) ||
    u.identifier.toLowerCase().includes(unitSearch.toLowerCase()),
  )

  const activeUsers = users.filter((u) => u.status === 'ACTIVE')
  const pendingUsers = users.filter((u) => u.status === 'PENDING')
  const displayUsers = tab === 'active' ? activeUsers : pendingUsers

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-800">Usuarios</h2>
        <p className="text-sm text-slate-500 mt-0.5">Administradores y propietarios del conjunto</p>
      </div>

      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit mb-6">
        <button
          onClick={() => setTab('active')}
          className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === 'active' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Activos ({activeUsers.length})
        </button>
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${tab === 'pending' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Pendientes
          {pendingUsers.length > 0 && (
            <span className="bg-amber-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
              {pendingUsers.length}
            </span>
          )}
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />)}
        </div>
      ) : displayUsers.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-lg">{tab === 'active' ? 'No hay usuarios activos' : 'No hay solicitudes pendientes'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayUsers.map((user) => {
            const linked = getUnitsForUser(user.id)
            return (
              <div key={user.id} className="bg-white border border-slate-200 rounded-xl px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-slate-800">{user.name}</p>
                      <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${roleBadge[user.role]}`}>
                        {roleLabel[user.role]}
                      </span>
                      {user.status === 'PENDING' && user.self_declared_type && (
                        <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-700">
                          {declaredTypeLabel[user.self_declared_type]}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-0.5">{user.email}</p>
                    <div className="flex flex-wrap gap-3 mt-0.5 text-xs text-slate-400">
                      {user.document_number && <span>CC {user.document_number}</span>}
                      {user.phone && <span>Tel. {user.phone}</span>}
                      <span>
                        Desde {new Date(user.created_at).toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    {user.reason && (
                      <p className="mt-2 text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2 italic">
                        "{user.reason}"
                      </p>
                    )}
                  </div>
                  {tab === 'pending' && (
                    <button
                      onClick={() => openApproval(user)}
                      className="shrink-0 px-3 py-1.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
                    >
                      Aprobar
                    </button>
                  )}
                </div>

                {tab === 'active' && linked.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {linked.map(({ unit, ownership }) => (
                      <span key={unit.id} className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 text-slate-600 text-xs rounded-lg">
                        {unit.full_name}
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${relationshipBadge[ownership.relationship_type ?? 'OWNER']}`}>
                          {relationshipLabel[ownership.relationship_type ?? 'OWNER']}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
                {tab === 'active' && user.role === 'OWNER' && linked.length === 0 && (
                  <p className="mt-2 text-xs text-amber-600 bg-amber-50 px-3 py-1.5 rounded-lg inline-block">
                    Sin unidades vinculadas
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={approving !== null}
        title="Aprobar solicitud de acceso"
        onClose={() => setApproving(null)}
      >
        {approving && (
          <div className="space-y-4">
            <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-0.5">
              <p className="font-medium text-slate-800">{approving.name}</p>
              <p className="text-slate-500">{approving.email}</p>
              {approving.document_number && <p className="text-slate-400 text-xs">CC {approving.document_number} · Tel. {approving.phone}</p>}
              {approving.self_declared_type && (
                <p className="text-xs text-blue-600 font-medium pt-0.5">
                  {declaredTypeLabel[approving.self_declared_type]}
                </p>
              )}
              {approving.reason && (
                <p className="text-xs text-slate-500 italic border-t border-slate-200 pt-2 mt-1">"{approving.reason}"</p>
              )}
            </div>

            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">
                Asignar unidad(es) <span className="text-red-500">*</span>
              </p>

              <input
                type="text"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder="Buscar por nombre o identificador..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 mb-2"
              />

              <div className="space-y-1 max-h-44 overflow-y-auto border border-slate-100 rounded-lg p-1">
                {filteredUnits.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-3">Sin resultados</p>
                ) : (
                  filteredUnits.map((unit) => {
                    const checked = assignments.some((a) => a.unitId === unit.id)
                    const assignment = assignments.find((a) => a.unitId === unit.id)
                    return (
                      <div key={unit.id} className="rounded-lg">
                        <label className="flex items-center gap-3 p-2 hover:bg-slate-50 cursor-pointer rounded-lg">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUnit(unit.id)}
                            className="w-4 h-4 text-blue-600 rounded shrink-0"
                          />
                          <span className="text-sm text-slate-700 flex-1">{unit.full_name}</span>
                        </label>
                        {checked && assignment && (
                          <div className="px-9 pb-2">
                            <select
                              value={assignment.relationshipType}
                              onChange={(e) => setRelationship(unit.id, e.target.value as RelationshipType)}
                              className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                              <option value="OWNER">Propietario</option>
                              <option value="TENANT">Arrendatario</option>
                              <option value="RESIDENT">Residente</option>
                            </select>
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              {assignments.length > 0 ? (
                <p className="text-xs text-blue-600 mt-1.5">
                  {assignments.length} unidad(es) seleccionada(s)
                </p>
              ) : (
                <p className="text-xs text-red-500 mt-1.5">
                  Debes asignar al menos una unidad para aprobar
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setApproving(null)}
                className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => void handleApprove()}
                disabled={approvalLoading || assignments.length === 0}
                className="flex-1 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {approvalLoading ? 'Aprobando...' : 'Confirmar aprobación'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
