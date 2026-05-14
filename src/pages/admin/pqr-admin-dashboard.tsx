import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTickets, getCategories } from '@/services/pqr.service'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { ViewSwitcher, type ViewMode } from '@/components/ui/view-switcher'
import { useDefaultViewMode } from '@/hooks/use-default-view-mode'
import type { PqrTicket, PqrCategory, PqrStatus } from '@/domain/types/domain.types'

type StatusFilter = 'all' | 'open' | 'pending_owner' | 'closed'

const STATUS_GROUPS: Record<StatusFilter, PqrStatus[]> = {
  all: ['OPEN', 'IN_REVIEW', 'PENDING_OWNER', 'RESOLVED_PENDING_ACCEPTANCE', 'CLOSED', 'FORCE_CLOSED'],
  open: ['OPEN', 'IN_REVIEW'],
  pending_owner: ['PENDING_OWNER', 'RESOLVED_PENDING_ACCEPTANCE'],
  closed: ['CLOSED', 'FORCE_CLOSED'],
}

const PRIORITY_BADGE: Record<string, string> = {
  CRITICAL: 'bg-red-100 text-red-700',
  HIGH: 'bg-orange-100 text-orange-700',
  MEDIUM: 'bg-yellow-100 text-yellow-700',
  LOW: 'bg-slate-100 text-slate-600',
}
const PRIORITY_LABEL: Record<string, string> = {
  CRITICAL: 'Crítica', HIGH: 'Alta', MEDIUM: 'Media', LOW: 'Baja',
}
const PRIORITY_BORDER: Record<string, string> = {
  CRITICAL: 'border-l-red-600',
  HIGH: 'border-l-orange-500',
  MEDIUM: 'border-l-yellow-500',
  LOW: 'border-l-slate-400',
}
const PRIORITY_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }

export default function PqrAdminDashboard() {
  const navigate = useNavigate()

  const [tickets, setTickets] = useState<PqrTicket[]>([])
  const [categories, setCategories] = useState<PqrCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const defaultMode = useDefaultViewMode()
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [tix, cats] = await Promise.all([getTickets(), getCategories()])
        if (cancelled) return
        setTickets(tix.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]))
        setCategories(cats)
      } catch {
        // continuar con listas vacías
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  const getCategoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Sin categoría'

  const stats = {
    open: tickets.filter((t) => t.status === 'OPEN').length,
    in_review: tickets.filter((t) => t.status === 'IN_REVIEW').length,
    waiting_owner: tickets.filter((t) => t.status === 'PENDING_OWNER').length,
    overdue: tickets.filter(
      (t) => ['OPEN', 'IN_REVIEW', 'PENDING_OWNER'].includes(t.status) &&
        new Date(t.sla_deadline).getTime() < Date.now(),
    ).length,
  }

  const displayed = tickets.filter((t) => STATUS_GROUPS[statusFilter].includes(t.status))

  const filterTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'all', label: 'Todos', count: tickets.length },
    { key: 'open', label: 'Activos', count: tickets.filter((t) => STATUS_GROUPS.open.includes(t.status)).length },
    { key: 'pending_owner', label: 'Pend. propietario', count: tickets.filter((t) => STATUS_GROUPS.pending_owner.includes(t.status)).length },
    { key: 'closed', label: 'Cerrados', count: tickets.filter((t) => STATUS_GROUPS.closed.includes(t.status)).length },
  ]

  const columns: ColumnDef<PqrTicket>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (t) => (
        <button
          onClick={() => navigate(`/app/admin/pqr/${t.id}`)}
          className="font-mono text-xs text-blue-600 hover:underline"
        >
          {t.id}
        </button>
      ),
    },
    {
      key: 'subject',
      header: 'Asunto',
      sortable: true,
      render: (t) => (
        <span className="font-medium text-slate-800 line-clamp-1 max-w-50 block">{t.subject}</span>
      ),
    },
    {
      key: 'unit_id',
      header: 'Unidad',
      sortable: true,
      render: (t) => <span className="text-slate-500 text-xs font-mono">{t.unit_id}</span>,
    },
    {
      key: 'category_id',
      header: 'Categoría',
      render: (t) => <span className="text-xs text-slate-500">{getCategoryName(t.category_id)}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      sortable: true,
      render: (t) => <PqrStatusBadge status={t.status} />,
    },
    {
      key: 'priority',
      header: 'Prioridad',
      sortable: true,
      render: (t) => (
        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${PRIORITY_BADGE[t.priority]}`}>
          {PRIORITY_LABEL[t.priority]}
        </span>
      ),
    },
    {
      key: 'sla_deadline',
      header: 'SLA',
      sortable: true,
      render: (t) => ['OPEN', 'IN_REVIEW', 'PENDING_OWNER'].includes(t.status)
        ? <SlaIndicator deadline={t.sla_deadline} />
        : <span className="text-xs text-slate-400">—</span>,
    },
    {
      key: 'created_at',
      header: 'Fecha',
      sortable: true,
      render: (t) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {new Date(t.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
        </span>
      ),
    },
    {
      key: 'nav',
      header: '',
      render: (t) => (
        <button
          onClick={() => navigate(`/app/admin/pqr/${t.id}`)}
          className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
          title="Ver detalle"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        </button>
      ),
      className: 'w-12',
    },
  ]

  if (loading) return <div className="py-8 text-center text-slate-400">Cargando bandeja...</div>

  return (
    <div className="max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Bandeja de PQR</h2>
          <p className="text-sm text-slate-500 mt-0.5">{tickets.length} ticket(s) en total</p>
        </div>
        <ViewSwitcher value={viewMode} onChange={setViewMode} modes={['table', 'cards']} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-slate-200 border-l-4 border-l-blue-400 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 uppercase font-semibold tracking-wide">Abiertos</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{stats.open}</p>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-indigo-400 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 uppercase font-semibold tracking-wide">En revisión</p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">{stats.in_review}</p>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-amber-400 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 uppercase font-semibold tracking-wide">Esp. propietario</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{stats.waiting_owner}</p>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-red-400 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 uppercase font-semibold tracking-wide">SLA vencido</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{stats.overdue}</p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="mb-4 border-b border-slate-200">
        <div className="flex gap-1 overflow-x-auto">
          {filterTabs.map((tab) => (
            <button key={tab.key} onClick={() => setStatusFilter(tab.key)}
              className={`px-4 py-2.5 font-medium text-sm whitespace-nowrap transition-colors border-b-2 -mb-px ${
                statusFilter === tab.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.label} <span className="text-xs ml-1 opacity-60">({tab.count})</span>
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'table' ? (
        <DataTable
          data={displayed}
          columns={columns}
          rowKey={(t) => t.id}
          defaultPageSize={15}
          filterFn={(t, q) =>
            t.id.toLowerCase().includes(q) ||
            t.subject.toLowerCase().includes(q) ||
            t.unit_id.toLowerCase().includes(q) ||
            getCategoryName(t.category_id).toLowerCase().includes(q)
          }
          filterPlaceholder="Buscar por ID, asunto, unidad..."
          emptyMessage="No hay tickets en esta categoría."
        />
      ) : viewMode === 'cards' || viewMode === 'tabs' ? (
        displayed.length === 0 ? (
          <div className="text-center py-12 text-slate-400">No hay tickets en esta categoría.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayed.map((ticket) => (
              <AdminTicketCard
                key={ticket.id}
                ticket={ticket}
                categoryName={getCategoryName(ticket.category_id)}
                onNavigate={() => navigate(`/app/admin/pqr/${ticket.id}`)}
              />
            ))}
          </div>
        )
      ) : null}
    </div>
  )
}

function AdminTicketCard({ ticket, categoryName, onNavigate }: {
  ticket: PqrTicket
  categoryName: string
  onNavigate: () => void
}) {
  const borderColor = PRIORITY_BORDER[ticket.priority] ?? 'border-l-slate-400'
  return (
    <div
      className={`bg-white border border-slate-200 border-l-4 ${borderColor} rounded-xl p-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow`}
      onClick={onNavigate}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs text-slate-400">{ticket.id}</p>
          <p className="font-semibold text-slate-800 line-clamp-2 mt-0.5">{ticket.subject}</p>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onNavigate() }}
          className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors shrink-0 ml-2"
          title="Ver detalle"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{categoryName}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_BADGE[ticket.priority]}`}>
          {PRIORITY_LABEL[ticket.priority]}
        </span>
        <span className="text-xs text-slate-400 font-mono">{ticket.unit_id}</span>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <PqrStatusBadge status={ticket.status} />
        {['OPEN', 'IN_REVIEW', 'PENDING_OWNER'].includes(ticket.status) && (
          <SlaIndicator deadline={ticket.sla_deadline} />
        )}
      </div>

      <p className="text-xs text-slate-400 mt-2">
        {new Date(ticket.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
      </p>
    </div>
  )
}
