import type { Building, Unit, Ownership } from '@/domain/types/domain.types'
import type { SafeUser } from './auth.service'
import { supabase } from '@/lib/supabase'
import { mapSupabaseError } from '@/lib/supabase-errors'

export async function getBuildings(): Promise<Building[]> {
  const { data, error } = await supabase.from('buildings').select('*').order('name')
  if (error) throw mapSupabaseError(error)
  return data as Building[]
}

export async function createBuilding(data: Pick<Building, 'name' | 'type'>): Promise<Building> {
  const { data: created, error } = await supabase.from('buildings').insert(data).select().single()
  if (error) throw mapSupabaseError(error)
  return created as Building
}

export async function deleteBuilding(id: string): Promise<void> {
  const { error } = await supabase.from('buildings').delete().eq('id', id)
  if (error) throw mapSupabaseError(error)
}

export async function getUnits(): Promise<Unit[]> {
  const { data, error } = await supabase.from('units').select('*').order('full_name')
  if (error) throw mapSupabaseError(error)
  return data as Unit[]
}

export async function createUnit(data: Omit<Unit, 'id' | 'created_at'>): Promise<Unit> {
  const { data: created, error } = await supabase.from('units').insert(data).select().single()
  if (error) throw mapSupabaseError(error)
  return created as Unit
}

export async function deleteUnit(id: string): Promise<void> {
  const { error } = await supabase.from('units').delete().eq('id', id)
  if (error) throw mapSupabaseError(error)
}

export async function getUsers(): Promise<SafeUser[]> {
  const { data, error } = await supabase.from('users').select('*').order('name')
  if (error) throw mapSupabaseError(error)
  return data as SafeUser[]
}

export async function getPendingUsers(): Promise<SafeUser[]> {
  const { data, error } = await supabase
    .from('users').select('*').eq('status', 'PENDING').order('created_at')
  if (error) throw mapSupabaseError(error)
  return data as SafeUser[]
}

export async function getOwnerships(): Promise<Ownership[]> {
  const { data, error } = await supabase.from('ownerships').select('*')
  if (error) throw mapSupabaseError(error)
  return data as Ownership[]
}

export async function getOwnershipsByUser(userId: string): Promise<Ownership[]> {
  const { data, error } = await supabase
    .from('ownerships')
    .select('*')
    .eq('user_id', userId)
  if (error) throw mapSupabaseError(error)
  return data as Ownership[]
}

export async function activateUser(
  userId: string,
  assignments: { unitId: string; relationshipType: Ownership['relationship_type'] }[],
): Promise<void> {
  const { error: userError } = await supabase
    .from('users').update({ status: 'ACTIVE' }).eq('id', userId)
  if (userError) throw mapSupabaseError(userError)

  const now = new Date().toISOString().slice(0, 10)
  const rows = assignments.map(({ unitId, relationshipType }) => ({
    unit_id: unitId,
    user_id: userId,
    relationship_type: relationshipType,
    start_date: now,
    end_date: null,
    status: 'ACTIVE',
  }))

  const { error: ownershipError } = await supabase.from('ownerships').insert(rows)
  if (ownershipError) {
    await supabase.from('users').update({ status: 'PENDING' }).eq('id', userId)
    throw mapSupabaseError(ownershipError)
  }
}
