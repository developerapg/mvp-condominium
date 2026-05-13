import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCategories, createTicket } from '@/services/pqr.service'
import { getOwnerships } from '@/services/core.service'
import { useAuthStore } from '@/stores/auth-store'

import type { PqrCategory } from '@/domain/types/domain.types'

const PRIORITY_BADGE: Record<string, string> = {
  CRITICAL: 'bg-red-100 text-red-700',
  HIGH: 'bg-orange-100 text-orange-700',
  MEDIUM: 'bg-yellow-100 text-yellow-700',
  LOW: 'bg-slate-100 text-slate-600',
}
const PRIORITY_LABEL: Record<string, string> = { CRITICAL: 'Crítica', HIGH: 'Alta', MEDIUM: 'Media', LOW: 'Baja' }

export default function PqrNewPage() {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id)
  const [userUnit, setUserUnit] = useState<string | null>(null)

  const [categories, setCategories] = useState<PqrCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    void (async () => {
      const [cats, ownerships] = await Promise.all([getCategories(), getOwnerships()])
      setCategories(cats)
      const active = ownerships.find((o) => o.user_id === userId && o.status === 'ACTIVE')
      setUserUnit(active?.unit_id ?? null)
      setLoading(false)
    })()
  }, [userId])

  const selectedCat = categories.find((c) => c.id === categoryId)

  async function handleSubmit() {
    setError('')
    if (!categoryId) { setError('Selecciona una categoría'); return }
    if (subject.trim().length < 5) { setError('El asunto debe tener al menos 5 caracteres'); return }
    if (description.trim().length < 20) { setError('La descripción debe tener al menos 20 caracteres'); return }
    setSubmitting(true)
    try {
      const ticket = await createTicket({ unit_id: userUnit!, user_id: userId!, category_id: categoryId, subject: subject.trim(), description: description.trim() })
      navigate(`/app/pqr/${ticket.id}`, { state: { justCreated: true } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al radicar ticket')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="py-8 text-slate-400">Cargando categorías...</div>

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/app/pqr')} className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-500">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Radicar PQR</h2>
          <p className="text-sm text-slate-500">Describe tu solicitud, queja o sugerencia</p>
        </div>
      </div>

      <div className="grid md:grid-cols-[1fr_260px] gap-6 items-start">
        {/* Formulario */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {/* Categoría */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Categoría *</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">Selecciona una categoría</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Asunto */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Asunto *</label>
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)}
              placeholder="Ej. Filtración en baño principal"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            <p className="text-xs text-slate-400 mt-1">{subject.length}/5 mín.</p>
          </div>

          {/* Descripción */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Descripción *</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Cuéntanos con detalle qué sucede, cuándo ocurrió y cómo nos puedes ayudar a reproducirlo..."
              rows={5}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            <p className="text-xs text-slate-400 mt-1">{description.length}/20 mín.</p>
          </div>

          {error && <p className="text-red-500 text-sm bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button onClick={() => navigate('/app/pqr')}
              className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
              Cancelar
            </button>
            <button onClick={() => void handleSubmit()} disabled={submitting}
              className="flex-1 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {submitting ? 'Radicando...' : 'Radicar PQR'}
            </button>
          </div>
        </div>

        {/* Panel de info de categoría — desktop */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          {!selectedCat ? (
            <p className="text-sm text-slate-400 text-center py-8 px-2">
              Selecciona una categoría para ver sus detalles
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-800">{selectedCat.name}</p>
              <span className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${PRIORITY_BADGE[selectedCat.priority]}`}>
                Prioridad {PRIORITY_LABEL[selectedCat.priority]}
              </span>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                SLA: {selectedCat.sla_hours}h para primera respuesta
              </div>
              {selectedCat.description && (
                <p className="text-xs text-slate-500 leading-relaxed border-t border-slate-200 pt-3">{selectedCat.description}</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
