import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTickets, getCategories } from '@/services/pqr.service'
import { useAuthStore } from '@/stores/auth-store'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import type { PqrTicket, PqrCategory, PqrStatus } from '@/domain/types/mock-database.types'

type FilterTab = 'open' | 'pending_owner' | 'closed' | 'all'

const STATUS_FILTERS: Record<FilterTab, PqrStatus[]> = {
  open: ['OPEN'],
  pending_owner: ['PENDING_OWNER'],
  closed: ['CLOSED', 'FORCE_CLOSED'],
  all: ['OPEN', 'IN_REVIEW', 'PENDING_OWNER', 'RESOLVED_PENDING_ACCEPTANCE', 'CLOSED', 'FORCE_CLOSED'],
}

const PRIORITY_BORDER_COLOR: Record<string, string> = {
  CRITICAL: 'border-l-red-600',
  HIGH: 'border-l-orange-500',
  MEDIUM: 'border-l-yellow-500',
  LOW: 'border-l-gray-400',
}

export default function PqrListPage() {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId)

  const [tickets, setTickets] = useState<PqrTicket[]>([])
  const [categories, setCategories] = useState<PqrCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')

  useEffect(() => {
    void (async () => {
      const [tix, cats] = await Promise.all([getTickets(), getCategories()])
      setTickets(tix)
      setCategories(cats)
      setLoading(false)
    })()
  }, [])

  const getCategoryName = (categoryId: string) => {
    return categories.find((c) => c.id === categoryId)?.name || 'Sin categoría'
  }

  const filteredTickets = tickets
    .filter((t) => t.user_id === userId)
    .filter((t) => STATUS_FILTERS[activeTab].includes(t.status))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: 'open', label: 'Abiertos', count: tickets.filter((t) => t.user_id === userId && STATUS_FILTERS.open.includes(t.status)).length },
    { key: 'pending_owner', label: 'Pendiente mi respuesta', count: tickets.filter((t) => t.user_id === userId && STATUS_FILTERS.pending_owner.includes(t.status)).length },
    { key: 'closed', label: 'Cerrados', count: tickets.filter((t) => t.user_id === userId && STATUS_FILTERS.closed.includes(t.status)).length },
    { key: 'all', label: 'Todos', count: tickets.filter((t) => t.user_id === userId).length },
  ]

  if (loading) return <div className="p-6 text-center">Cargando tickets...</div>

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Mis PQR</h1>
            <p className="text-slate-600 mt-1">Gestiona tus solicitudes, problemas y quejas</p>
          </div>
          <button
            onClick={() => navigate('/app/pqr/new')}
            className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            + Radicar PQR
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-6 border-b border-slate-200">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-3 font-medium text-sm whitespace-nowrap transition-colors border-b-2 -mb-px ${
                  activeTab === tab.key
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-600 hover:text-slate-800'
                }`}
              >
                {tab.label} <span className="text-xs text-slate-500 ml-1">({tab.count})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Tickets List */}
        {filteredTickets.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500 mb-4">No hay tickets en esta categoría</p>
            <button
              onClick={() => navigate('/app/pqr/new')}
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              Radicar tu primer PQR
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredTickets.map((ticket) => {
              const borderColor = PRIORITY_BORDER_COLOR[ticket.priority] || 'border-l-gray-400'

              return (
                <div
                  key={ticket.id}
                  onClick={() => navigate(`/app/pqr/${ticket.id}`)}
                  className={`bg-white border border-slate-200 rounded-lg p-4 cursor-pointer hover:shadow-md transition-shadow ${borderColor} border-l-4`}
                >
                  <div className="flex flex-col gap-3">
                    {/* Header: ID, Status, SLA */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <p className="text-xs font-mono text-slate-500">{ticket.id}</p>
                        <p className="text-lg font-semibold text-slate-800 line-clamp-2">{ticket.subject}</p>
                      </div>
                      <div className="flex gap-2 items-start">
                        <PqrStatusBadge status={ticket.status} />
                        {['OPEN', 'IN_REVIEW'].includes(ticket.status) && (
                          <SlaIndicator deadline={ticket.sla_deadline} />
                        )}
                      </div>
                    </div>

                    {/* Category + Priority + Rejections */}
                    <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                      <span className="bg-slate-100 px-3 py-1 rounded-full text-xs font-medium">
                        {getCategoryName(ticket.category_id)}
                      </span>
                      {ticket.rejection_count > 0 && (
                        <span className="bg-red-50 text-red-700 px-3 py-1 rounded-full text-xs font-medium">
                          {ticket.rejection_count}/{2} rechazos
                        </span>
                      )}
                    </div>

                    {/* Created date */}
                    <p className="text-xs text-slate-500">
                      Creado {new Date(ticket.created_at).toLocaleDateString('es-CO', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
