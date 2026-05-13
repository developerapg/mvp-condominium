import type { User } from '@/domain/types/domain.types'
import { supabase } from '@/lib/supabase'
import { mapAuthError, mapSupabaseError } from '@/lib/supabase-errors'

export type SafeUser = Omit<User, 'password_plain'>

export async function login(email: string, password: string): Promise<SafeUser> {
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  if (authError) throw mapAuthError(authError)

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('*')
    .eq('auth_id', authData.user.id)
    .single()

  if (profileError) throw mapSupabaseError(profileError)

  if (profile.status === 'PENDING') {
    await supabase.auth.signOut()
    throw new Error('Tu cuenta está pendiente de aprobación. El administrador te notificará cuando esté activa.')
  }
  if (profile.status === 'SUSPENDED') {
    await supabase.auth.signOut()
    throw new Error('Tu cuenta ha sido suspendida. Contacta al administrador.')
  }

  return profile as SafeUser
}

export async function logout(): Promise<void> {
  await supabase.auth.signOut()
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
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
  })
  if (authError) throw mapAuthError(authError)
  if (!authData.user) throw new Error('Error al crear la cuenta. Intenta nuevamente.')

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .insert({
      auth_id: authData.user.id,
      email: data.email,
      name: data.name,
      role: 'OWNER',
      status: 'PENDING',
      phone: data.phone,
      document_number: data.document_number,
      self_declared_type: data.self_declared_type,
      reason: data.reason,
    })
    .select()
    .single()

  if (profileError) {
    await supabase.auth.signOut()
    throw mapSupabaseError(profileError)
  }

  return profile as SafeUser
}

export async function getSessionUser(): Promise<SafeUser | null> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return null

  const { data: profile, error } = await supabase
    .from('users')
    .select('*')
    .eq('auth_id', session.user.id)
    .single()

  if (error || !profile) return null
  return profile as SafeUser
}
