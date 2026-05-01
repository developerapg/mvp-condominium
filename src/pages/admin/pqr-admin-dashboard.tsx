import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTickets, getCategories } from '@/services/pqr.service'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import type { PqrTicket, PqrCategory } from '@/domain/types/mock-database.types'

type SortKey = 'id' | 'subject' | 'unit_id' | 'category' | 'status' | 'priority' | 'sla_deadline' | 'created_at'
type SortDir = 'asc' | 'desc'

const PAGE_SIZE = 15

const PRIORITY_ORDER: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
}

const STATUS_ORDER: Record<string, number> = {
  OPEN: 0,
  IN_REVIEW: 1,
  PENDING_OWNER: 2,
  RESOLVED_PENDING_ACCEPTANCE: 3,
  CLOSED: 4,
  FORCE_CLOSED: 5,
}

const PRIORITY_PILL: Record<string, string> = {
  CRITICAL: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
  HIGH: 'px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700',
  MEDIUM: 'px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700',
  LOW: 'px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600',
}

export default function PqrAdminDashboard() {
  const navigate = useNavigate()

  const [tickets, setTickets] = useState<PqrTicket[]>([])
  const [categories, setCategories] = useState<PqrCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('created_at')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [page, setPage] = useState(1)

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

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
      setPage(1)
    }
  }

  const filteredTickets = tickets
    .filter((t) => {
      const matchesSearch =
        t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.unit_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        getCategoryName(t.category_id).toLowerCase().includes(searchQuery.toLowerCase())
      return matchesSearch
    })
    .sort((a, b) => {
      let compareVal = 0

      if (sortKey === 'priority') {
        compareVal = (PRIORITY_ORDER[a.priority] || 3) - (PRIORITY_ORDER[b.priority] || 3)
      } else if (sortKey === 'status') {
        compareVal = (STATUS_ORDER[a.status] || 5) - (STATUS_ORDER[b.status] || 5)
      } else if (sortKey === 'sla_deadline') {
        compareVal = new Date(a.sla_deadline).getTime() - new Date(b.sla_deadline).getTime()
      } else if (sortKey === 'created_at') {
        compareVal = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      } else if (sortKey === 'category') {
        compareVal = getCategoryName(a.category_id).localeCompare(getCategoryName(b.category_id))
      } else {
        compareVal = String(a[sortKey as keyof PqrTicket]).localeCompare(String(b[sortKey as keyof PqrTicket]))
      }

      return sortDir === 'asc' ? compareVal : -compareVal
    })

  const stats = {
    open: tickets.filter((t) => t.status === 'OPEN').length,
    waiting_owner: tickets.filter((t) => t.status === 'PENDING_OWNER').length,
    overdue: tickets.filter(
      (t) =>
        ['OPEN', 'IN_REVIEW', 'PENDING_OWNER'].includes(t.status) &&
        new Date(t.sla_deadline).getTime() < new Date().getTime(),
    ).length,
    closed_today: tickets.filter(
      (t) =>
        (t.status === 'CLOSED' || t.status === 'FORCE_CLOSED') &&
        new Date(t.closed_at || t.created_at).toDateString() === new Date().toDateString(),
    ).length,
  }

  const totalPages = Math.ceil(filteredTickets.length / PAGE_SIZE)
  const pagedTickets = filteredTickets.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const SortTh = ({ col, label }: { col: SortKey; label: string }) => {
    const active = sortKey === col
    return (
      <th
        onClick={() => toggleSort(col)}
        className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide cursor-pointer select-none hover:text-slate-700 whitespace-nowrap"
      >
        {label}
        <span className="ml-1">
          {active ? (sortDir === 'asc' ? '↑' : '↓') : <span className="text-slate-300">↕</span>}
        </span>
      </th>
    )
  }

  if (loading) return <div className="p-6 text-center">Cargando bandeja...</div>

  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 to-white p-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-slate-800 mb-8">Bandeja de PQR</h1>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 mb-8">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase font-semibold">Abiertos</p>
            <p className="text-2xl font-bold text-blue-600 mt-2">{stats.open}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase font-semibold">Esperando owner</p>
            <p className="text-2xl font-bold text-purple-600 mt-2">{stats.waiting_owner}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase font-semibold">Vencidos</p>
            <p className="text-2xl font-bold text-red-600 mt-2">{stats.overdue}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase font-semibold">Cerrados hoy</p>
            <p className="text-2xl font-bold text-green-600 mt-2">{stats.closed_today}</p>
          </div>
        </div>

        {/* Search */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 mb-6">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(1)
            }}
            placeholder="Buscar por ID, asunto, unidad o categoría..."
            className="w-full px-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Table */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {filteredTickets.length === 0 ? (
            <div className="text-center py-12 p-6">
              <p className="text-slate-500">No hay tickets para mostrar</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <SortTh col="id" label="" />
                      <SortTh col="subject" label="Asunto" />
                      <SortTh col="unit_id" label="Unidad" />
                      <SortTh col="status" label="Estado" />
                      <SortTh col="priority" label="Prioridad" />
                      <SortTh col="sla_deadline" label="SLA" />
                      <SortTh col="created_at" label="Fecha" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedTickets.map((ticket) => (
                      <tr key={ticket.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-slate-500"><button onClick={()=> navigate(`/app/admin/pqr/${ticket.id}`)}>{ticket.id}{ticket.id}</button></td>
                        <td className="px-4 py-3 font-medium text-slate-800 max-w-[220px] truncate">{ticket.subject}</td>
                        <td className="px-4 py-3 text-slate-600 text-sm">{ticket.unit_id}</td>
                        <td className="px-4 py-3">
                          <PqrStatusBadge status={ticket.status} />
                        </td>
                        <td className="px-4 py-3">
                          <span className={PRIORITY_PILL[ticket.priority]}>{ticket.priority}</span>
                        </td>
                        <td className="px-4 py-3">
                          {['OPEN', 'IN_REVIEW', 'PENDING_OWNER'].includes(ticket.status) ? (
                            <SlaIndicator deadline={ticket.sla_deadline} />
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {new Date(ticket.created_at).toLocaleDateString('es-CO', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between text-xs text-slate-500">
                <span>{filteredTickets.length} tickets</span>
                <div className="flex gap-1 items-center">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-2 py-1 border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-50 transition-colors"
                  >
                    ‹
                  </button>
                  <span className="px-3 py-1">
                    {page} / {totalPages}
                  </span>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="px-2 py-1 border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-50 transition-colors"
                  >
                    ›
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
