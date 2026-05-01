interface SlaIndicatorProps {
  deadline: string
}

export default function SlaIndicator({ deadline }: SlaIndicatorProps) {
  const now = new Date().getTime()
  const deadlineTime = new Date(deadline).getTime()
  const remainingMs = deadlineTime - now
  const remainingHours = Math.max(0, remainingMs / (1000 * 60 * 60))

  const getStatus = () => {
    if (remainingMs <= 0) return { color: 'bg-red-100 text-red-700', label: 'Vencido' }
    if (remainingHours <= remainingHours * 0.3) return { color: 'bg-red-100 text-red-700', label: `${Math.ceil(remainingHours)}h restantes` }
    if (remainingHours <= remainingHours * 0.5) return { color: 'bg-yellow-100 text-yellow-700', label: `${Math.ceil(remainingHours)}h restantes` }
    return { color: 'bg-green-100 text-green-700', label: `${Math.ceil(remainingHours)}h restantes` }
  }

  const status = getStatus()

  return (
    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full ${status.color}`}>
      <div className={`w-2 h-2 rounded-full ${status.color.split(' ')[0]}`} />
      {status.label}
    </div>
  )
}
