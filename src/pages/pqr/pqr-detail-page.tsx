import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getTicket, getMessages, addMessage, acceptSolution, rejectSolution, getSurvey, submitSurvey } from '@/services/pqr.service'
import { useAuthStore } from '@/stores/auth-store'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import type { PqrTicket, PqrMessage, PqrSurvey } from '@/domain/types/mock-database.types'

export default function PqrDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId)

  const [ticket, setTicket] = useState<PqrTicket | null>(null)
  const [messages, setMessages] = useState<PqrMessage[]>([])
  const [survey, setSurvey] = useState<PqrSurvey | null>(null)
  const [loading, setLoading] = useState(true)
  const [messageContent, setMessageContent] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [csat, setCsat] = useState(0)
  const [csatComment, setCsatComment] = useState('')
  const [submittingSurvey, setSubmittingSurvey] = useState(false)

  useEffect(() => {
    void (async () => {
      if (!ticketId) return
      const [tix, msgs, surv] = await Promise.all([
        getTicket(ticketId),
        getMessages(ticketId),
        getSurvey(ticketId),
      ])
      setTicket(tix)
      setMessages(msgs)
      setSurvey(surv)
      setLoading(false)
    })()
  }, [ticketId])

  const handleSendMessage = async () => {
    if (!messageContent.trim() || !ticketId) return
    setSendingMessage(true)
    try {
      await addMessage(ticketId, messageContent.trim(), userId!, 'OWNER')
      const updated = await getTicket(ticketId)
      setTicket(updated)
      const msgs = await getMessages(ticketId)
      setMessages(msgs)
      setMessageContent('')
    } finally {
      setSendingMessage(false)
    }
  }

  const handleAcceptSolution = async () => {
    if (!ticketId) return
    try {
      const updated = await acceptSolution(ticketId)
      setTicket(updated)
      const msgs = await getMessages(ticketId)
      setMessages(msgs)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al aceptar solución')
    }
  }

  const handleRejectSolution = async () => {
    if (!ticketId || !rejectReason.trim()) return
    try {
      const updated = await rejectSolution(ticketId)
      setTicket(updated)
      const msgs = await getMessages(ticketId)
      setMessages(msgs)
      setRejectReason('')
      setShowRejectModal(false)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al rechazar solución')
    }
  }

  const handleSubmitSurvey = async () => {
    if (!ticketId || csat === 0) return
    setSubmittingSurvey(true)
    try {
      await submitSurvey(ticketId, userId!, csat, csatComment.trim() || undefined)
      const surv = await getSurvey(ticketId)
      setSurvey(surv)
      setCsat(0)
      setCsatComment('')
    } finally {
      setSubmittingSurvey(false)
    }
  }

  if (loading || !ticket) return <div className="p-6 text-center">Cargando ticket...</div>

  const isReadOnly = ['CLOSED', 'FORCE_CLOSED'].includes(ticket.status)
  const canRespond = ticket.status === 'PENDING_OWNER'

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/app/pqr')}
            className="text-blue-600 hover:text-blue-700 font-medium text-sm mb-4"
          >
            ← Volver a mis PQR
          </button>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-slate-500">{ticket.id}</p>
              <h1 className="text-3xl font-bold text-slate-800">{ticket.subject}</h1>
            </div>
            <div className="flex gap-2">
              <PqrStatusBadge status={ticket.status} />
              {['OPEN', 'IN_REVIEW'].includes(ticket.status) && (
                <SlaIndicator deadline={ticket.sla_deadline} />
              )}
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
          {/* Left column: Ticket info + Actions */}
          <div className="space-y-6">
            {/* Ticket Info Box */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500 uppercase font-semibold">Estado</p>
                  <p className="text-sm font-medium text-slate-800 mt-1">{ticket.status}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase font-semibold">Prioridad</p>
                  <p className="text-sm font-medium text-slate-800 mt-1">{ticket.priority}</p>
                </div>
                {ticket.rejection_count > 0 && (
                  <div>
                    <p className="text-xs text-slate-500 uppercase font-semibold">Rechazos</p>
                    <p className="text-sm font-medium text-red-600 mt-1">{ticket.rejection_count}/2</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-slate-500 uppercase font-semibold">Creado</p>
                  <p className="text-sm font-medium text-slate-800 mt-1">
                    {new Date(ticket.created_at).toLocaleDateString('es-CO')}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">Descripción</p>
                <p className="text-sm text-slate-700 mt-2 whitespace-pre-wrap">{ticket.description}</p>
              </div>
            </div>

            {/* Action Buttons */}
            {canRespond && (
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                <p className="text-sm font-medium text-slate-800 mb-4">Se propuso una solución. ¿Aceptas?</p>
                <div className="flex gap-3">
                  <button
                    onClick={handleAcceptSolution}
                    className="flex-1 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors"
                  >
                    ✓ Aceptar solución
                  </button>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    className="flex-1 py-3 bg-red-100 text-red-700 font-medium rounded-lg hover:bg-red-200 transition-colors"
                  >
                    ✗ Rechazar
                  </button>
                </div>
              </div>
            )}

            {/* CSAT Survey */}
            {isReadOnly && !survey && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 space-y-4">
                <h3 className="text-lg font-semibold text-blue-900">Encuesta de satisfacción</h3>
                <p className="text-sm text-blue-800">¿Qué tan satisfecho estás con la solución?</p>
                <div className="flex justify-center gap-2 mb-4">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => setCsat(star)}
                      className={`text-3xl transition-colors ${
                        csat >= star ? 'text-yellow-400' : 'text-slate-300 hover:text-yellow-200'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                {csat > 0 && (
                  <>
                    <textarea
                      value={csatComment}
                      onChange={(e) => setCsatComment(e.target.value)}
                      placeholder="Comentario adicional (opcional)..."
                      rows={2}
                      className="w-full px-4 py-3 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                    <button
                      onClick={handleSubmitSurvey}
                      disabled={submittingSurvey}
                      className="w-full py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                    >
                      {submittingSurvey ? 'Enviando...' : 'Enviar evaluación'}
                    </button>
                  </>
                )}
              </div>
            )}

            {survey && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                <p className="text-sm text-green-800">
                  ✓ Gracias por tu evaluación: <span className="font-bold">{survey.rating}/5 estrellas</span>
                </p>
              </div>
            )}
          </div>

          {/* Right column: Messages panel (fixed on desktop, stacked on mobile) */}
          <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-[600px] sticky top-6 lg:top-6">
            {/* Messages header */}
            <div className="border-b border-slate-200 px-4 py-3 flex-shrink-0">
              <h2 className="text-sm font-semibold text-slate-800">Conversación</h2>
            </div>

            {/* Messages list (scrollable) */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">Sin mensajes aún</p>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className="flex w-full">
                    {msg.sender_role === 'SYSTEM' ? (
                      <div className="flex justify-center w-full">
                        <div className="bg-slate-100 text-xs text-slate-600 font-medium px-3 py-1.5 rounded-full text-center max-w-xs">
                          {msg.content}
                        </div>
                      </div>
                    ) : (
                      <div className={`flex w-full ${msg.sender_role === 'OWNER' ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`rounded-lg px-4 py-2.5 max-w-xs ${
                            msg.sender_role === 'OWNER'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-900'
                          }`}
                        >
                          <p className={`text-xs font-medium mb-1 ${msg.sender_role === 'OWNER' ? '' : 'text-slate-600'}`}>
                            {msg.sender_role === 'OWNER' ? 'Tú' : 'Administración'}
                          </p>
                          <p className={`text-sm ${msg.sender_role === 'OWNER' ? 'text-blue-50' : 'text-slate-700'}`}>
                            {msg.content}
                          </p>
                          <p className={`text-xs mt-1 ${msg.sender_role === 'OWNER' ? 'text-blue-200' : 'text-slate-500'}`}>
                            {new Date(msg.created_at).toLocaleTimeString('es-CO', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Message input (if not read-only) */}
            {!isReadOnly && (
              <div className="border-t border-slate-200 p-4 flex-shrink-0 space-y-2">
                <textarea
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  placeholder="Escribe..."
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={sendingMessage || !messageContent.trim()}
                  className="w-full py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {sendingMessage ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Reject Modal */}
        {showRejectModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-sm w-full p-6 space-y-4">
              <h3 className="text-lg font-semibold text-slate-800">Rechazar solución</h3>
              <p className="text-sm text-slate-600">¿Por qué rechazas esta solución?</p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explica brevemente tu motivo..."
                rows={3}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
              />
              <div className="flex gap-3">
                <button
                  onClick={() => setShowRejectModal(false)}
                  className="flex-1 py-2 border border-slate-300 text-slate-600 font-medium rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleRejectSolution}
                  disabled={!rejectReason.trim()}
                  className="flex-1 py-2 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  Rechazar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
