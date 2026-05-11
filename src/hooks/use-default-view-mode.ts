import { useState, useEffect } from 'react'
import type { ViewMode } from '@/components/ui/view-switcher'

export function useDefaultViewMode(): ViewMode {
  const [mode, setMode] = useState<ViewMode>(() =>
    window.matchMedia('(min-width: 640px)').matches ? 'table' : 'cards'
  )
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)')
    const handler = (e: MediaQueryListEvent) => setMode(e.matches ? 'table' : 'cards')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return mode
}
