import type { ReservationStatus } from '@/domain/types/mock-database.types'

const config: Record<ReservationStatus, { label: string; className: string }> = {
  PENDING_DEPOSIT:  { label: 'Pendiente depósito', className: 'bg-yellow-100 text-yellow-700' },
  PENDING_APPROVAL: { label: 'En revisión',        className: 'bg-blue-100 text-blue-700' },
  APPROVED:         { label: 'Aprobada',           className: 'bg-green-100 text-green-700' },
  REJECTED:         { label: 'Rechazada',          className: 'bg-red-100 text-red-700' },
  CANCELLED:        { label: 'Cancelada',          className: 'bg-slate-100 text-slate-500' },
  COMPLETED:        { label: 'Completada',         className: 'bg-teal-100 text-teal-700' },
}

export default function ReservationStatusBadge({ status }: { status: ReservationStatus }) {
  const { label, className } = config[status]
  return (
    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${className}`}>
      {label}
    </span>
  )
}
