import type { User } from '@/domain/types/mock-database.types'
import { db } from '@/mocks/mock-local-repository'
import { mockNetworkDelay } from '@/mocks/utils/mock-network-delay'
import { newId } from '@/mocks/utils/new-id'

export type SafeUser = Omit<User, 'password_plain'>

export async function login(email: string, password: string): Promise<SafeUser> {
  await mockNetworkDelay()
  const { users } = db.snapshot()
  const user = users.find((u) => u.email === email && u.password_plain === password)
  if (!user) throw new Error('Credenciales incorrectas')
  if (user.status === 'PENDING') {
    throw new Error('Tu cuenta está pendiente de aprobación. El administrador te notificará cuando esté activa.')
  }
  if (user.status === 'SUSPENDED') {
    throw new Error('Tu cuenta ha sido suspendida. Contacta al administrador.')
  }
  const { password_plain: _, ...safeUser } = user
  return safeUser
}

export interface RegisterData {
  name: string
  email: string
  password: string
  phone: string
  document_number: string
  self_declared_type: User['self_declared_type']
  reason: string
}

export async function register(data: RegisterData): Promise<SafeUser> {
  await mockNetworkDelay()
  const { users } = db.snapshot()
  if (users.some((u) => u.email === data.email)) {
    throw new Error('Ya existe una cuenta con ese correo electrónico')
  }
  const newUser: User = {
    id: newId('usr'),
    email: data.email,
    name: data.name,
    role: 'OWNER',
    status: 'PENDING',
    password_plain: data.password,
    phone: data.phone,
    document_number: data.document_number,
    self_declared_type: data.self_declared_type,
    reason: data.reason,
    created_at: new Date().toISOString(),
  }
  db.update('users', (items) => [...items, newUser])
  const { password_plain: _, ...safeUser } = newUser
  return safeUser
}
