import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  getTicket, getMessages, addMessage, assignAndReview,
  proposeSolution, confirmClose, forceClose,
} from '@/services/pqr.service'
import { useAuthStore } from '@/stores/auth-store'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import Modal from '@/components/ui/modal'
import type { PqrTicket, PqrMessage } from '@/domain/types/domain.types'

export default function PqrAdminDetail() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id)

  const [ticket, setTicket] = useState<PqrTicket | null>(null)
  const [messages, setMessages] = useState<PqrMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [messageContent, setMessageContent] = useState('')
  const [solutionProposal, setSolutionProposal] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [actionInProgress, setActionInProgress] = useState(false)
  const [showForceCloseModal, setShowForceCloseModal] = useState(false)
  const [showMessages, setShowMessages] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (!ticketId) { setLoading(false); return }
      try {
        const [tix, msgs] = await Promise.all([getTicket(ticketId), getMessages(ticketId)])
        if (cancelled) return
        setTicket(tix); setMessages(msgs)
      } catch {
        // continuar con estado vacío
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [ticketId])

  async function refresh() {
    if (!ticketId) return
    const [tix, msgs] = await Promise.all([getTicket(ticketId), getMessages(ticketId)])
    setTicket(tix); setMessages(msgs)
  }

  async function handleSendMessage() {
    if (!messageContent.trim() || !ticketId) return
    setSendingMessage(true)
    try { await addMessage(ticketId, messageContent.trim(), userId!, 'ADMIN'); await refresh(); setMessageContent('') }
    finally { setSendingMessage(false) }
  }

  async function handleAssignAndReview() {
    if (!ticketId || !userId) return
    setActionInProgress(true)
    try { await assignAndReview(ticketId, userId); await refresh() }
    finally { setActionInProgress(false) }
  }

  async function handleProposeSolution() {
    if (!ticketId || !solutionProposal.trim()) return
    setActionInProgress(true)
    try {
      await addMessage(ticketId, solutionProposal.trim(), userId!, 'ADMIN')
      await proposeSolution(ticketId)
      await refresh()
      setSolutionProposal('')
    } finally { setActionInProgress(false) }
  }

  async function handleConfirmClose() {
    if (!ticketId) return
    setActionInProgress(true)
    try { await confirmClose(ticketId); await refresh() }
    finally { setActionInProgress(false) }
  }

  async function handleForceClose() {
    if (!ticketId) return
    setActionInProgress(true)
    try { await forceClose(ticketId); await refresh(); setShowForceCloseModal(false) }
    finally { setActionInProgress(false) }
  }

  const unreadCount = messages.filter((m) => m.sender_role === 'OWNER' && !m.read_at).length

  if (loading || !ticket) return <div className="py-8 text-center text-slate-400">Cargando ticket...</div>

  const isClosed = ['CLOSED', 'FORCE_CLOSED'].includes(ticket.status)

  return (
    <div className="max-w-3xl mx-auto">
      {/* Back */}
      <button onClick={() => navigate('/app/admin/pqr')} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-5 transition-colors">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        Volver a bandeja
      </button>

      {/* Header — same pattern as owner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-slate-400">{ticket.id}</p>
            <h2 className="text-lg font-semibold text-slate-800 mt-0.5">{ticket.subject}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {['OPEN', 'IN_REVIEW', 'PENDING_OWNER'].includes(ticket.status) && (
              <SlaIndicator deadline={ticket.sla_deadline} />
            )}
            <PqrStatusBadge status={ticket.status} />
            <button
              onClick={() => setShowMessages(true)}
              className="relative flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
              </svg>
              <span className="hidden sm:inline">Conversación</span>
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
            <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Estado</p>
            <p className="text-sm font-medium text-slate-800 mt-1">{ticket.status}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Prioridad</p>
            <p className="text-sm font-medium text-slate-800 mt-1">{ticket.priority}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Unidad</p>
            <p className="text-sm font-medium font-mono text-slate-800 mt-1">{ticket.unit_id}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Creado</p>
            <p className="text-sm font-medium text-slate-800 mt-1">
              {new Date(ticket.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
            </p>
          </div>
          {ticket.assigned_to && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Asignado a</p>
              <p className="text-sm font-medium font-mono text-slate-800 mt-1">{ticket.assigned_to}</p>
            </div>
          )}
          {ticket.rejection_count > 0 && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide">Rechazos</p>
              <p className="text-sm font-medium text-red-600 mt-1">{ticket.rejection_count}/2</p>
            </div>
          )}
        </div>

        {/* Description */}
        <div className="mt-4 pt-4 border-t border-slate-100">
          <p className="text-xs text-slate-400 uppercase font-semibold tracking-wide mb-2">Descripción</p>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{ticket.description}</p>
        </div>
      </div>

      {/* Admin actions */}
      {ticket.status === 'OPEN' && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4">
          <p className="text-sm text-blue-800 mb-3">Este ticket no ha sido asignado. Asígnate para comenzar la revisión.</p>
          <button onClick={() => void handleAssignAndReview()} disabled={actionInProgress}
            className="w-full py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {actionInProgress ? 'Asignando...' : 'Asignarme y revisar'}
          </button>
        </div>
      )}

      {ticket.status === 'IN_REVIEW' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4 space-y-3">
          <label className="block text-sm font-medium text-slate-700">Proponer solución</label>
          <textarea value={solutionProposal} onChange={(e) => setSolutionProposal(e.target.value)}
            placeholder="Describe la solución propuesta..." rows={3}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none" />
          <button onClick={() => void handleProposeSolution()} disabled={actionInProgress || !solutionProposal.trim()}
            className="w-full py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors">
            {actionInProgress ? 'Proponiendo...' : 'Proponer solución'}
          </button>
        </div>
      )}

      {ticket.status === 'RESOLVED_PENDING_ACCEPTANCE' && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4 space-y-3">
          <p className="text-sm text-green-800 font-medium">El propietario aceptó la solución. Confirma el cierre del ticket.</p>
          <button onClick={() => void handleConfirmClose()} disabled={actionInProgress}
            className="w-full py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors">
            {actionInProgress ? 'Cerrando...' : 'Confirmar cierre'}
          </button>
        </div>
      )}

      {!isClosed && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
          <button onClick={() => setShowForceCloseModal(true)}
            className="w-full py-2 text-red-600 border border-red-200 text-sm font-medium rounded-lg hover:bg-red-50 transition-colors">
            Cierre forzoso
          </button>
        </div>
      )}

      {/* Force close modal */}
      <Modal open={showForceCloseModal} title="Cierre forzoso del ticket" onClose={() => setShowForceCloseModal(false)}>
        <div className="space-y-4">
          <p className="text-sm text-slate-600">¿Estás seguro? Esta acción cerrará el ticket sin la aceptación del propietario y no se puede deshacer.</p>
          <div className="flex gap-3">
            <button onClick={() => setShowForceCloseModal(false)}
              className="flex-1 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50">
              Cancelar
            </button>
            <button onClick={() => void handleForceClose()} disabled={actionInProgress}
              className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50">
              {actionInProgress ? 'Cerrando...' : 'Confirmar cierre'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Messages drawer */}
      <div
        className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-300 ${showMessages ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setShowMessages(false)}
      />
      <div className={`fixed inset-y-0 right-0 z-50 w-105 max-w-full bg-white shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out ${showMessages ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="border-b border-slate-200 px-4 py-3 flex items-center justify-between shrink-0">
          <div>
            <p className="text-xs font-mono text-slate-400">{ticket.id}</p>
            <h3 className="text-sm font-semibold text-slate-800">Conversación</h3>
          </div>
          <button onClick={() => setShowMessages(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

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
                  <div className={`flex w-full ${msg.sender_role === 'ADMIN' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`rounded-xl px-3 py-2 max-w-xs ${msg.sender_role === 'ADMIN' ? 'bg-green-600 text-white' : 'bg-slate-100 text-slate-900'}`}>
                      <p className={`text-xs font-medium mb-1 ${msg.sender_role === 'ADMIN' ? 'text-green-100' : 'text-slate-600'}`}>
                        {msg.sender_role === 'ADMIN' ? 'Administración' : 'Propietario'}
                      </p>
                      <p className={`text-sm ${msg.sender_role === 'ADMIN' ? 'text-white' : 'text-slate-700'}`}>{msg.content}</p>
                      <p className={`text-xs mt-1 ${msg.sender_role === 'ADMIN' ? 'text-green-200' : 'text-slate-400'}`}>
                        {new Date(msg.created_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {!isClosed && (
          <div className="border-t border-slate-200 p-4 shrink-0 space-y-2">
            <textarea value={messageContent} onChange={(e) => setMessageContent(e.target.value)}
              placeholder="Escribe un mensaje..." rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            <button onClick={() => void handleSendMessage()} disabled={sendingMessage || !messageContent.trim()}
              className="w-full py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {sendingMessage ? 'Enviando...' : 'Enviar'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
