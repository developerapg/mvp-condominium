import { create } from 'zustand'

interface AuthState {
  userId: string | null
  setUserId: (id: string) => void
  clearUserId: () => void
}

const SESSION_KEY = 'condominium_user_id'

export const useAuthStore = create<AuthState>()((set) => ({
  userId: sessionStorage.getItem(SESSION_KEY),
  setUserId: (id) => {
    sessionStorage.setItem(SESSION_KEY, id)
    set({ userId: id })
  },
  clearUserId: () => {
    sessionStorage.removeItem(SESSION_KEY)
    set({ userId: null })
  },
}))
