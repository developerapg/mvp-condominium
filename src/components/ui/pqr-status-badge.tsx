import type { PqrStatus } from '@/domain/types/mock-database.types'

interface PqrStatusBadgeProps {
  status: PqrStatus
}

export default function PqrStatusBadge({ status }: PqrStatusBadgeProps) {
  const statusConfig: Record<PqrStatus, { bg: string; text: string; label: string }> = {
    OPEN: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Abierto' },
    IN_REVIEW: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'En revisión' },
    PENDING_OWNER: { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Espera tu respuesta' },
    RESOLVED_PENDING_ACCEPTANCE: { bg: 'bg-green-100', text: 'text-green-700', label: 'Pendiente confirmación' },
    CLOSED: { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Cerrado' },
    FORCE_CLOSED: { bg: 'bg-red-100', text: 'text-red-700', label: 'Cerrado (forzado)' },
  }

  const config = statusConfig[status]

  return (
    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  )
}
