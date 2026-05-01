import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCategories, createTicket } from '@/services/pqr.service'
import { useAuthStore } from '@/stores/auth-store'
import { db } from '@/mocks/mock-local-repository'
import type { PqrCategory } from '@/domain/types/mock-database.types'

export default function PqrNewPage() {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId)

  const ownership = userId ? db.snapshot().ownerships.find((o) => o.user_id === userId && o.status === 'ACTIVE') : null
  const userUnit = ownership?.unit_id

  const [categories, setCategories] = useState<PqrCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [categoryId, setCategoryId] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [attachments, setAttachments] = useState<{ name: string }[]>([])

  useEffect(() => {
    void (async () => {
      const cats = await getCategories()
      setCategories(cats)
      setLoading(false)
    })()
  }, [])

  async function handleSubmit() {
    setError('')
    if (!categoryId) { setError('Selecciona una categoría'); return }
    if (!subject.trim() || subject.length < 5) { setError('El asunto debe tener al menos 5 caracteres'); return }
    if (!description.trim() || description.length < 20) { setError('La descripción debe tener al menos 20 caracteres'); return }

    setSubmitting(true)
    try {
      const ticket = await createTicket({
        unit_id: userUnit!,
        user_id: userId!,
        category_id: categoryId,
        subject: subject.trim(),
        description: description.trim(),
      })
      navigate(`/app/pqr/${ticket.id}`, { state: { justCreated: true } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al radicar ticket')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="p-6 text-center">Cargando categorías...</div>

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white p-6">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-2">Radicar un PQR</h1>
          <p className="text-slate-600">Describe tu problema, solicitud o sugerencia y nos encargaremos</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-6">
          {/* Categoría */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Categoría *</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Selecciona una categoría</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} (SLA: {cat.sla_hours}h)
                </option>
              ))}
            </select>
          </div>

          {/* Asunto */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Asunto *</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ej. Filtración en baño principal"
              className="w-full px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-slate-500 mt-1">Mínimo 5 caracteres ({subject.length}/5)</p>
          </div>

          {/* Descripción */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Descripción *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cuéntanos con detalle qué sucede..."
              rows={6}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
            <p className="text-xs text-slate-500 mt-1">Mínimo 20 caracteres ({description.length}/20)</p>
          </div>

          {/* Adjuntos (simulado) */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Adjuntos (opcional)</label>
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center">
              <p className="text-sm text-slate-600">Click para agregar fotos o documentos</p>
              <p className="text-xs text-slate-500 mt-1">Máximo 5 archivos, 10MB total</p>
            </div>
            {attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {attachments.map((att, i) => (
                  <div key={i} className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-lg text-sm">
                    <span>📎 {att.name}</span>
                    <button
                      onClick={() => setAttachments(attachments.filter((_, j) => j !== i))}
                      className="text-red-500 hover:text-red-700 font-bold"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-red-500 text-sm bg-red-50 px-4 py-3 rounded-lg">{error}</p>}

          {/* Botones */}
          <div className="flex gap-3 pt-4">
            <button
              onClick={() => navigate('/app/pqr')}
              className="flex-1 py-3 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={() => void handleSubmit()}
              disabled={submitting}
              className="flex-1 py-3 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Radicando...' : 'Radicar PQR'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
