import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTickets, getCategories } from '@/services/pqr.service'
import { useAuthStore } from '@/stores/auth-store'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { ViewSwitcher, type ViewMode } from '@/components/ui/view-switcher'
import { useDefaultViewMode } from '@/hooks/use-default-view-mode'
import FabButton from '@/components/ui/fab-button'
import type { PqrTicket, PqrCategory, PqrStatus } from '@/domain/types/domain.types'

type FilterTab = 'open' | 'pending_owner' | 'closed' | 'all'

const STATUS_FILTERS: Record<FilterTab, PqrStatus[]> = {
  open: ['OPEN', 'IN_REVIEW'],
  pending_owner: ['PENDING_OWNER'],
  closed: ['CLOSED', 'FORCE_CLOSED', 'RESOLVED_PENDING_ACCEPTANCE'],
  all: ['OPEN', 'IN_REVIEW', 'PENDING_OWNER', 'RESOLVED_PENDING_ACCEPTANCE', 'CLOSED', 'FORCE_CLOSED'],
}

const PRIORITY_BORDER: Record<string, string> = {
  CRITICAL: 'border-l-red-600',
  HIGH: 'border-l-orange-500',
  MEDIUM: 'border-l-yellow-500',
  LOW: 'border-l-slate-400',
}

const PRIORITY_LABEL: Record<string, string> = {
  CRITICAL: 'Crítica', HIGH: 'Alta', MEDIUM: 'Media', LOW: 'Baja',
}
const PRIORITY_BADGE: Record<string, string> = {
  CRITICAL: 'bg-red-100 text-red-700',
  HIGH: 'bg-orange-100 text-orange-700',
  MEDIUM: 'bg-yellow-100 text-yellow-700',
  LOW: 'bg-slate-100 text-slate-600',
}

export default function PqrListPage() {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id)

  const [tickets, setTickets] = useState<PqrTicket[]>([])
  const [categories, setCategories] = useState<PqrCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [filterQuery, setFilterQuery] = useState('')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [tix, cats] = await Promise.all([getTickets(), getCategories()])
        if (cancelled) return
        setTickets(tix); setCategories(cats)
      } catch {
        // continuar con listas vacías
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  const getCategoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Sin categoría'

  const myTickets = tickets.filter((t) => t.user_id === userId)
  const byStatus = myTickets
    .filter((t) => STATUS_FILTERS[activeTab].includes(t.status))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  const filteredTickets = filterQuery
    ? byStatus.filter((t) =>
        t.id.toLowerCase().includes(filterQuery.toLowerCase()) ||
        t.subject.toLowerCase().includes(filterQuery.toLowerCase()) ||
        getCategoryName(t.category_id).toLowerCase().includes(filterQuery.toLowerCase())
      )
    : byStatus

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: 'all', label: 'Todos', count: myTickets.length },
    { key: 'open', label: 'Abiertos', count: myTickets.filter((t) => STATUS_FILTERS.open.includes(t.status)).length },
    { key: 'pending_owner', label: 'Pendiente mi respuesta', count: myTickets.filter((t) => STATUS_FILTERS.pending_owner.includes(t.status)).length },
    { key: 'closed', label: 'Cerrados', count: myTickets.filter((t) => STATUS_FILTERS.closed.includes(t.status)).length },
  ]

  const columns: ColumnDef<PqrTicket>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (t) => (
        <button
          onClick={() => navigate(`/app/pqr/${t.id}`)}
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
        <span className="font-medium text-slate-800 line-clamp-1">{t.subject}</span>
      ),
    },
    {
      key: 'category_id',
      header: 'Categoría',
      render: (t) => <span className="text-xs text-slate-500">{getCategoryName(t.category_id)}</span>,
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
      key: 'status',
      header: 'Estado',
      sortable: true,
      render: (t) => <PqrStatusBadge status={t.status} />,
    },
    {
      key: 'sla_deadline',
      header: 'SLA',
      render: (t) => ['OPEN', 'IN_REVIEW'].includes(t.status)
        ? <SlaIndicator deadline={t.sla_deadline} />
        : <span className="text-xs text-slate-400">—</span>,
    },
    {
      key: 'created_at',
      header: 'Creado',
      sortable: true,
      render: (t) => (
        <span className="text-xs text-slate-500">
          {new Date(t.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
        </span>
      ),
    },
    {
      key: 'nav',
      header: '',
      render: (t) => (
        <button
          onClick={() => navigate(`/app/pqr/${t.id}`)}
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

  if (loading) return <div className="py-8 text-center text-slate-400">Cargando tickets...</div>

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Mis PQR</h2>
          <p className="text-sm text-slate-500 mt-0.5">Solicitudes, quejas y sugerencias</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Buscar..."
              className="pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg w-36 sm:w-48 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
          </div>
          <ViewSwitcher value={viewMode} onChange={setViewMode} modes={['table', 'cards']} />
        </div>
      </div>

      {viewMode === 'table' && (
        <>
          <div className="mb-4 border-b border-slate-200">
            <div className="flex gap-1 overflow-x-auto">
              {tabs.map((tab) => (
                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2.5 font-medium text-sm whitespace-nowrap transition-colors border-b-2 -mb-px ${
                    activeTab === tab.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {tab.label} <span className="text-xs ml-1 opacity-60">({tab.count})</span>
                </button>
              ))}
            </div>
          </div>
          <DataTable
            data={filteredTickets}
            columns={columns}
            rowKey={(t) => t.id}
            externalFilter
            emptyMessage="No hay tickets en esta categoría."
          />
        </>
      )}

      {viewMode === 'cards' && (
        <>
          <div className="mb-4 border-b border-slate-200">
            <div className="flex gap-1 overflow-x-auto">
              {tabs.map((tab) => (
                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2.5 font-medium text-sm whitespace-nowrap transition-colors border-b-2 -mb-px ${
                    activeTab === tab.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {tab.label} <span className="text-xs ml-1 opacity-60">({tab.count})</span>
                </button>
              ))}
            </div>
          </div>
          {filteredTickets.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <p>No hay tickets en esta categoría</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTickets.map((ticket) => (
                <TicketCard key={ticket.id} ticket={ticket} categoryName={getCategoryName(ticket.category_id)} onNavigate={() => navigate(`/app/pqr/${ticket.id}`)} />
              ))}
            </div>
          )}
        </>
      )}
      <FabButton onClick={() => navigate('/app/pqr/new')} label="Radicar PQR" />
    </div>
  )
}

function TicketCard({ ticket, categoryName, onNavigate }: { ticket: PqrTicket; categoryName: string; onNavigate: () => void }) {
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
        {ticket.rejection_count > 0 && (
          <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-700 font-medium">
            {ticket.rejection_count}/2 rechazos
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <PqrStatusBadge status={ticket.status} />
        {['OPEN', 'IN_REVIEW'].includes(ticket.status) && (
          <SlaIndicator deadline={ticket.sla_deadline} />
        )}
      </div>

      <p className="text-xs text-slate-400 mt-2">
        {new Date(ticket.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
      </p>
    </div>
  )
}
