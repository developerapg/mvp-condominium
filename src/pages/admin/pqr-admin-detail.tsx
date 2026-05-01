import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  getTicket,
  getMessages,
  addMessage,
  assignAndReview,
  proposeSolution,
  confirmClose,
  forceClose,
} from '@/services/pqr.service'
import { useAuthStore } from '@/stores/auth-store'
import PqrStatusBadge from '@/components/ui/pqr-status-badge'
import SlaIndicator from '@/components/ui/sla-indicator'
import type { PqrTicket, PqrMessage } from '@/domain/types/mock-database.types'

export default function PqrAdminDetail() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId)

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
    void (async () => {
      if (!ticketId) return
      const [tix, msgs] = await Promise.all([getTicket(ticketId), getMessages(ticketId)])
      setTicket(tix)
      setMessages(msgs)
      setLoading(false)
    })()
  }, [ticketId])

  const refreshTicketAndMessages = async () => {
    if (!ticketId) return
    const [tix, msgs] = await Promise.all([getTicket(ticketId), getMessages(ticketId)])
    setTicket(tix)
    setMessages(msgs)
  }

  const handleSendMessage = async () => {
    if (!messageContent.trim() || !ticketId) return
    setSendingMessage(true)
    try {
      await addMessage(ticketId, messageContent.trim(), userId!, 'ADMIN')
      await refreshTicketAndMessages()
      setMessageContent('')
    } finally {
      setSendingMessage(false)
    }
  }

  const handleAssignAndReview = async () => {
    if (!ticketId || !userId) return
    setActionInProgress(true)
    try {
      await assignAndReview(ticketId, userId)
      await refreshTicketAndMessages()
    } finally {
      setActionInProgress(false)
    }
  }

  const handleProposeSolution = async () => {
    if (!ticketId || !solutionProposal.trim()) return
    setActionInProgress(true)
    try {
      await addMessage(ticketId, solutionProposal.trim(), userId!, 'ADMIN')
      await proposeSolution(ticketId)
      await refreshTicketAndMessages()
      setSolutionProposal('')
    } finally {
      setActionInProgress(false)
    }
  }

  const handleConfirmClose = async () => {
    if (!ticketId) return
    setActionInProgress(true)
    try {
      await confirmClose(ticketId)
      await refreshTicketAndMessages()
    } finally {
      setActionInProgress(false)
    }
  }

  const handleForceClose = async () => {
    if (!ticketId) return
    setActionInProgress(true)
    try {
      await forceClose(ticketId)
      await refreshTicketAndMessages()
      setShowForceCloseModal(false)
    } finally {
      setActionInProgress(false)
    }
  }

  if (loading || !ticket) return <div className="p-6 text-center">Cargando ticket...</div>

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/app/admin/pqr')}
            className="text-blue-600 hover:text-blue-700 font-medium text-sm mb-4"
          >
            ← Volver a bandeja
          </button>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-slate-500">{ticket.id}</p>
              <h1 className="text-3xl font-bold text-slate-800">{ticket.subject}</h1>
            </div>
            <div className="flex gap-2 items-center">
              <PqrStatusBadge status={ticket.status} />
              {['OPEN', 'IN_REVIEW', 'PENDING_OWNER'].includes(ticket.status) && (
                <SlaIndicator deadline={ticket.sla_deadline} />
              )}
              <button
                onClick={() => setShowMessages(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                <span>💬</span> Mensajes
              </button>
            </div>
          </div>
        </div>

        {/* Single-column layout */}
        <div className="grid grid-cols-1 gap-6">
          {/* Ticket info + Actions */}
          <div className="space-y-6 max-w-2xl">
            {/* Ticket Info Box */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div>
                  <p className="text-xs text-slate-500 uppercase font-semibold">Estado</p>
                  <p className="text-sm font-medium text-slate-800 mt-1">{ticket.status}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase font-semibold">Prioridad</p>
                  <p className="text-sm font-medium text-slate-800 mt-1">{ticket.priority}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase font-semibold">Unidad</p>
                  <p className="text-sm font-medium text-slate-800 mt-1">{ticket.unit_id}</p>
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
                {ticket.assigned_to && (
                  <div>
                    <p className="text-xs text-slate-500 uppercase font-semibold">Asignado a</p>
                    <p className="text-sm font-medium text-slate-800 mt-1">{ticket.assigned_to}</p>
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">Descripción</p>
                <p className="text-sm text-slate-700 mt-2 whitespace-pre-wrap">{ticket.description}</p>
              </div>
            </div>

            {/* Auto-assign notification & button */}
            {ticket.status === 'OPEN' && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800 mb-3">Este ticket aún no ha sido asignado. Asígnate automáticamente para comenzar la revisión.</p>
                <button
                  onClick={handleAssignAndReview}
                  disabled={actionInProgress}
                  className="w-full px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {actionInProgress ? 'Asignando...' : 'Asignarme y revisar'}
                </button>
              </div>
            )}

            {/* Admin Actions */}
            {!['CLOSED', 'FORCE_CLOSED'].includes(ticket.status) && (
              <div className="space-y-4">
                {/* Propose Solution */}
                {ticket.status === 'IN_REVIEW' && (
                  <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                    <label className="block text-sm font-medium text-slate-700">Proponer solución</label>
                    <textarea
                      value={solutionProposal}
                      onChange={(e) => setSolutionProposal(e.target.value)}
                      placeholder="Describe la solución propuesta..."
                      rows={3}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
                    />
                    <button
                      onClick={handleProposeSolution}
                      disabled={actionInProgress || !solutionProposal.trim()}
                      className="w-full py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
                    >
                      {actionInProgress ? 'Proponiendo...' : 'Proponer solución'}
                    </button>
                  </div>
                )}

                {/* Confirm Close */}
                {ticket.status === 'RESOLVED_PENDING_ACCEPTANCE' && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-6 space-y-3">
                    <p className="text-sm text-green-800 font-medium">El propietario aceptó la solución. Confirma el cierre del ticket.</p>
                    <button
                      onClick={handleConfirmClose}
                      disabled={actionInProgress}
                      className="w-full py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
                    >
                      {actionInProgress ? 'Cerrando...' : 'Confirmar cierre'}
                    </button>
                  </div>
                )}

                {/* Force Close Button */}
                <div className="bg-white border border-slate-200 rounded-lg p-6">
                  <button
                    onClick={() => setShowForceCloseModal(true)}
                    className="w-full py-3 bg-red-100 text-red-700 font-medium rounded-lg hover:bg-red-200 transition-colors"
                  >
                    Cierre forzoso
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Force Close Modal */}
        {showForceCloseModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-sm w-full p-6 space-y-4">
              <h3 className="text-lg font-semibold text-red-600">Cierre forzoso del ticket</h3>
              <p className="text-sm text-slate-600">
                ¿Estás seguro de que deseas cerrar este ticket de forma forzosa? Esta acción no se puede deshacer.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowForceCloseModal(false)}
                  className="flex-1 py-2 border border-slate-300 text-slate-600 font-medium rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleForceClose}
                  disabled={actionInProgress}
                  className="flex-1 py-2 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  {actionInProgress ? 'Cerrando...' : 'Cerrar'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Messages Drawer */}
        <div
          className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-300 ${
            showMessages ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          onClick={() => setShowMessages(false)}
        />

        <div
          className={`fixed inset-y-0 right-0 z-50 w-[420px] max-w-full bg-white shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out ${
            showMessages ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Header */}
          <div className="border-b border-slate-200 px-4 py-3 flex items-center justify-between shrink-0">
            <div>
              <p className="text-xs font-mono text-slate-500">{ticket?.id}</p>
              <h2 className="text-sm font-semibold text-slate-800">Conversación</h2>
            </div>
            <button
              onClick={() => setShowMessages(false)}
              className="text-slate-400 hover:text-slate-600 text-xl leading-none"
            >
              ✕
            </button>
          </div>

          {/* Messages list */}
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
                      <div
                        className={`rounded-lg px-4 py-2.5 max-w-xs ${
                          msg.sender_role === 'ADMIN'
                            ? 'bg-green-600 text-white'
                            : 'bg-slate-100 text-slate-900'
                        }`}
                      >
                        <p className={`text-xs font-medium mb-1 ${msg.sender_role === 'ADMIN' ? '' : 'text-slate-600'}`}>
                          {msg.sender_role === 'ADMIN' ? 'Administración' : 'Propietario'}
                        </p>
                        <p className={`text-sm ${msg.sender_role === 'ADMIN' ? 'text-green-50' : 'text-slate-700'}`}>
                          {msg.content}
                        </p>
                        <p className={`text-xs mt-1 ${msg.sender_role === 'ADMIN' ? 'text-green-200' : 'text-slate-500'}`}>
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

          {/* Input */}
          {!['CLOSED', 'FORCE_CLOSED'].includes(ticket?.status ?? '') && (
            <div className="border-t border-slate-200 p-4 shrink-0 space-y-2">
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
    </div>
  )
}
