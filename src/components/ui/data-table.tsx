import { useState, useMemo } from 'react'

export type SortDirection = 'asc' | 'desc' | null

export interface ColumnDef<T> {
  key: string
  header: string
  sortable?: boolean
  render: (row: T) => React.ReactNode
  className?: string
}

interface DataTableProps<T> {
  data: T[]
  columns: ColumnDef<T>[]
  rowKey: (row: T) => string
  pageSizeOptions?: number[]
  defaultPageSize?: number
  filterPlaceholder?: string
  filterFn?: (row: T, query: string) => boolean
  emptyMessage?: string
  externalFilter?: boolean
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  pageSizeOptions = [10, 25, 50],
  defaultPageSize = 10,
  filterPlaceholder = 'Filtrar...',
  filterFn,
  emptyMessage = 'No hay registros.',
  externalFilter = false,
}: DataTableProps<T>) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(defaultPageSize)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterQuery, setFilterQuery] = useState('')
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<SortDirection>(null)

  function handleSort(key: string) {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : sortDir === 'desc' ? null : 'asc')
      if (sortDir === 'desc') setSortKey(null)
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
    setPage(1)
  }

  const filtered = useMemo(() => {
    if (!filterQuery || !filterFn) return data
    return data.filter((row) => filterFn(row, filterQuery.toLowerCase()))
  }, [data, filterQuery, filterFn])

  const sorted = useMemo(() => {
    if (!sortKey || !sortDir) return filtered
    const col = columns.find((c) => c.key === sortKey)
    if (!col) return filtered
    return [...filtered].sort((a, b) => {
      const av = String((a as Record<string, unknown>)[sortKey] ?? '')
      const bv = String((b as Record<string, unknown>)[sortKey] ?? '')
      const cmp = av.localeCompare(bv, 'es', { numeric: true })
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [filtered, sortKey, sortDir, columns])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const paged = sorted.slice((safePage - 1) * pageSize, safePage * pageSize)

  function SortIcon({ col }: { col: ColumnDef<T> }) {
    if (!col.sortable) return null
    const active = sortKey === col.key
    return (
      <span className="ml-1 inline-flex flex-col gap-px opacity-60">
        {active && sortDir === 'asc' ? (
          <svg className="w-3 h-3 text-blue-600 opacity-100" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 3l4 6H2z" />
          </svg>
        ) : active && sortDir === 'desc' ? (
          <svg className="w-3 h-3 text-blue-600 opacity-100" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 9L2 3h8z" />
          </svg>
        ) : (
          <svg className="w-3 h-3" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 2l3 4H3zM6 10L3 6h6z" opacity=".4" />
          </svg>
        )}
      </span>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Mostrar</span>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}
            className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span className="text-xs text-slate-500">registros</span>
        </div>

        {filterFn && !externalFilter && (
          <div className="flex items-center gap-2">
            {filterOpen && (
              <input
                autoFocus
                type="text"
                value={filterQuery}
                onChange={(e) => { setFilterQuery(e.target.value); setPage(1) }}
                placeholder={filterPlaceholder}
                className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-40 sm:w-52 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
            <button
              onClick={() => { setFilterOpen((v) => !v); if (filterOpen) setFilterQuery('') }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filterOpen || filterQuery
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Filtrar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
              </svg>
              Filtrar
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortable && handleSort(col.key)}
                  className={`px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap ${
                    col.sortable ? 'cursor-pointer select-none hover:text-slate-700' : ''
                  } ${col.className ?? ''}`}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.header}
                    <SortIcon col={col} />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-slate-400">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paged.map((row) => (
                <tr key={rowKey(row)} className="hover:bg-slate-50 transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className={`px-4 py-3 ${col.className ?? ''}`}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          {sorted.length === 0
            ? 'Sin resultados'
            : `Mostrando ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, sorted.length)} de ${sorted.length}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage === 1}
            className="px-2 py-1 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-100 transition-colors"
          >
            ‹ Ant.
          </button>
          <span className="px-3 py-1 rounded-lg bg-blue-600 text-white font-medium">
            {safePage}
          </span>
          <span className="px-1">de {totalPages}</span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage === totalPages}
            className="px-2 py-1 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-100 transition-colors"
          >
            Sig. ›
          </button>
        </div>
      </div>
    </div>
  )
}
