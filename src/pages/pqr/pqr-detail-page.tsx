import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getTicket, getMessages, addMessage, acceptSolution, rejectSolution, getSurvey, submitSurvey } from '@/services/pqr.service'
import { useAuthStore } from '@/stores/auth-store'
import { supabase } from '@/lib/supabase'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import Drawer from '@/components/ui/drawer'
import Modal from '@/components/ui/modal'
import type { PqrTicket, PqrMessage, PqrSurvey } from '@/domain/types/domain.types'

const PRIORITY_LABEL: Record<string, string> = { CRITICAL: 'CrÃ­tica', HIGH: 'Alta', MEDIUM: 'Media', LOW: 'Baja' }

export default function PqrDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id)

  const [ticket, setTicket] = useState<PqrTicket | null>(null)
  const [messages, setMessages] = useState<PqrMessage[]>([])
  const [survey, setSurvey] = useState<PqrSurvey | null>(null)
  const [loading, setLoading] = useState(true)
  const [messageContent, setMessageContent] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [csat, setCsat] = useState(0)
  const [csatComment, setCsatComment] = useState('')
  const [submittingSurvey, setSubmittingSurvey] = useState(false)
  const [actionError, setActionError] = useState('')
  const chatBottomRef = useRef<HTMLDivElement>(null)

  // Carga inicial
  useEffect(() => {
    void (async () => {
      if (!ticketId) return
      const [tix, msgs, surv] = await Promise.all([
        getTicket(ticketId),
        getMessages(ticketId),
        getSurvey(ticketId),
      ])
      setTicket(tix); setMessages(msgs); setSurvey(surv); setLoading(false)
    })()
  }, [ticketId])

  // Realtime subscription â€” nuevos mensajes llegan sin refetch
  useEffect(() => {
    if (!ticketId) return

    const channel = supabase
      .channel(`pqr_messages:${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'pqr_messages',
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          setMessages((prev) => {
            // Evitar duplicados si el INSERT fue originado por este cliente
            const incoming = payload.new as PqrMessage
            if (prev.some((m) => m.id === incoming.id)) return prev
            return [...prev, incoming]
          })
        },
      )
      .subscribe()

    return () => { void supabase.removeChannel(channel) }
  }, [ticketId])

  // Auto-scroll al Ãºltimo mensaje cuando el drawer estÃ¡ abierto
  useEffect(() => {
    if (showChat) {
      setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    }
  }, [messages, showChat])

  const handleSendMessage = async () => {
    if (!messageContent.trim() || !ticketId || !userId) return
    setSendingMessage(true)
    try {
      // La subscription Realtime agrega el mensaje al estado automÃ¡ticamente.
      // Solo necesitamos hacer el insert â€” no refetch.
      await addMessage(ticketId, messageContent.trim(), userId, 'OWNER')
      setMessageContent('')
    } finally {
      setSendingMessage(false)
    }
  }

  const handleAcceptSolution = async () => {
    if (!ticketId) return
    setActionError('')
    try {
      const updated = await acceptSolution(ticketId)
      setTicket(updated)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al aceptar la soluciÃ³n.')
    }
  }

  const handleRejectSolution = async () => {
    if (!ticketId || !rejectReason.trim()) return
    setActionError('')
    try {
      const updated = await rejectSolution(ticketId)
      setTicket(updated)
      setRejectReason(''); setShowRejectModal(false)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al rechazar la soluciÃ³n.')
    }
  }

  const handleSubmitSurvey = async () => {
    if (!ticketId || csat === 0 || !userId) return
    setSubmittingSurvey(true)
    try {
      const saved = await submitSurvey(ticketId, userId, csat, csatComment.trim() || undefined)
      setSurvey(saved); setCsat(0); setCsatComment('')
    } finally {
      setSubmittingSurvey(false)
    }
  }

  if (loading || !ticket) return <div className="py-8 text-center text-slate-400">Cargando ticket...</div>

  const isReadOnly = ['CLOSED', 'FORCE_CLOSED'].includes(ticket.status)
  const canRespond = ticket.status === 'PENDING_OWNER'
  const unreadCount = messages.filter((m) => !m.read_at && m.sender_role !== 'OWNER').length

  return (
    <div className="max-w-3xl mx-auto">
      {/* Back */}
      <button onClick={() => navigate('/app/pqr')} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-5 transition-colors">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        Volver a mis PQR
      </button>

      {actionError && (
        <p className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {actionError}
        </p>
      )}

      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-slate-400">{ticket.reference_number ?? ticket.id}</p>
            <h2 className="text-lg font-semibold text-slate-800 mt-0.5">{ticket.subject}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {['OPEN', 'IN_REVIEW'].includes(ticket.status) && <SlaIndicator deadline={ticket.sla_deadline} />}
            <PqrStatusBadge status={ticket.status} />
            <button
              onClick={() => setShowChat(true)}
              className="relative flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              title="Ver conversaciÃ³n"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
              </svg>
              <span className="hidden sm:inline">ConversaciÃ³n</span>
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Metadata grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 pt-4 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Prioridad</p>
            <p className="text-sm font-medium text-slate-700 mt-0.5">{PRIORITY_LABEL[ticket.priority]}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Creado</p>
            <p className="text-sm font-medium text-slate-700 mt-0.5">
              {new Date(ticket.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
            </p>
          </div>
          {ticket.rejection_count > 0 && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Rechazos</p>
              <p className="text-sm font-medium text-red-600 mt-0.5">{ticket.rejection_count}/2</p>
            </div>
          )}
          {ticket.closed_at && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Cerrado</p>
              <p className="text-sm font-medium text-slate-700 mt-0.5">
                {new Date(ticket.closed_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
        <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide mb-2">DescripciÃ³n</p>
        <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{ticket.description}</p>
      </div>

      {/* Action â€” accept/reject solution */}
      {canRespond && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 mb-4">
          <p className="text-sm font-semibold text-amber-800 mb-3">La administraciÃ³n propuso una soluciÃ³n. Â¿La aceptas?</p>
          <div className="flex gap-3">
            <button onClick={() => void handleAcceptSolution()}
              className="flex-1 py-2.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors">
              âœ“ Aceptar soluciÃ³n
            </button>
            <button onClick={() => setShowRejectModal(true)}
              className="flex-1 py-2.5 bg-red-100 text-red-700 text-sm font-medium rounded-lg hover:bg-red-200 transition-colors">
              âœ— Rechazar
            </button>
          </div>
        </div>
      )}

      {/* CSAT Survey */}
      {isReadOnly && !survey && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 mb-4">
          <h3 className="text-sm font-semibold text-blue-900 mb-1">Encuesta de satisfacciÃ³n</h3>
          <p className="text-xs text-blue-700 mb-3">Â¿QuÃ© tan satisfecho estÃ¡s con la soluciÃ³n?</p>
          <div className="flex gap-2 mb-3">
            {[1, 2, 3, 4, 5].map((star) => (
              <button key={star} onClick={() => setCsat(star)}
                className={`text-2xl transition-colors ${csat >= star ? 'text-yellow-400' : 'text-slate-300 hover:text-yellow-300'}`}>
                â˜…
              </button>
            ))}
          </div>
          {csat > 0 && (
            <div className="space-y-2">
              <textarea value={csatComment} onChange={(e) => setCsatComment(e.target.value)}
                placeholder="Comentario adicional (opcional)..." rows={2}
                className="w-full px-3 py-2 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              <button onClick={() => void handleSubmitSurvey()} disabled={submittingSurvey}
                className="w-full py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
                {submittingSurvey ? 'Enviando...' : 'Enviar evaluaciÃ³n'}
              </button>
            </div>
          )}
        </div>
      )}

      {survey && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-sm text-green-800">
          âœ“ Gracias por tu evaluaciÃ³n: <strong>{survey.rating}/5 estrellas</strong>
          {survey.comment && <p className="mt-1 text-xs italic">"{survey.comment}"</p>}
        </div>
      )}

      {/* Chat Drawer */}
      <Drawer open={showChat} onClose={() => setShowChat(false)} title={`ConversaciÃ³n Â· ${ticket.reference_number ?? ticket.id}`} width="w-96">
        <div className="flex flex-col h-full">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">Sin mensajes aÃºn</p>
            ) : messages.map((msg) => (
              <div key={msg.id} className="flex w-full">
                {msg.sender_role === 'SYSTEM' ? (
                  <div className="flex justify-center w-full">
                    <div className="bg-slate-100 text-xs text-slate-500 font-medium px-3 py-1.5 rounded-full text-center max-w-xs">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div className={`flex w-full ${msg.sender_role === 'OWNER' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`rounded-xl px-3 py-2 max-w-[75%] ${msg.sender_role === 'OWNER' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-900'}`}>
                      <p className={`text-xs font-semibold mb-0.5 ${msg.sender_role === 'OWNER' ? 'text-blue-100' : 'text-slate-500'}`}>
                        {msg.sender_role === 'OWNER' ? 'TÃº' : 'AdministraciÃ³n'}
                      </p>
                      <p className={`text-sm ${msg.sender_role === 'OWNER' ? 'text-white' : 'text-slate-800'}`}>{msg.content}</p>
                      <p className={`text-xs mt-1 ${msg.sender_role === 'OWNER' ? 'text-blue-200' : 'text-slate-400'}`}>
                        {new Date(msg.created_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div ref={chatBottomRef} />
          </div>

          {!isReadOnly && (
            <div className="border-t border-slate-200 p-4 space-y-2 shrink-0">
              <textarea value={messageContent} onChange={(e) => setMessageContent(e.target.value)}
                placeholder="Escribe un mensaje..." rows={3}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              <button onClick={() => void handleSendMessage()} disabled={sendingMessage || !messageContent.trim()}
                className="w-full py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
                {sendingMessage ? 'Enviando...' : 'Enviar mensaje'}
              </button>
            </div>
          )}
        </div>
      </Drawer>

      {/* Reject Modal */}
      <Modal open={showRejectModal} title="Rechazar soluciÃ³n" onClose={() => setShowRejectModal(false)}>
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Â¿Por quÃ© rechazas esta soluciÃ³n?</p>
          <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explica brevemente tu motivo..." rows={3}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
          <div className="flex gap-3">
            <button onClick={() => setShowRejectModal(false)}
              className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50">
              Cancelar
            </button>
            <button onClick={() => void handleRejectSolution()} disabled={!rejectReason.trim()}
              className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50">
              Rechazar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

