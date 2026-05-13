import { create } from 'zustand'
import type { SafeUser } from '@/services/auth.service'

interface AuthState {
  user: SafeUser | null
  setUser: (user: SafeUser) => void
  clearUser: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  clearUser: () => set({ user: null }),
}))
