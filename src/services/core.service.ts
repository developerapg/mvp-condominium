import type { Building, Unit, Ownership } from '@/domain/types/mock-database.types'
import type { SafeUser } from './auth.service'
import { db } from '@/mocks/mock-local-repository'
import { mockNetworkDelay } from '@/mocks/utils/mock-network-delay'
import { newId } from '@/mocks/utils/new-id'

export async function getBuildings(): Promise<Building[]> {
  await mockNetworkDelay()
  return db.snapshot().buildings
}

export async function getUnits(): Promise<Unit[]> {
  await mockNetworkDelay()
  return db.snapshot().units
}

export async function getUsers(): Promise<SafeUser[]> {
  await mockNetworkDelay()
  return db.snapshot().users.map(({ password_plain: _, ...u }) => u)
}

export async function getPendingUsers(): Promise<SafeUser[]> {
  await mockNetworkDelay()
  return db
    .snapshot()
    .users.filter((u) => u.status === 'PENDING')
    .map(({ password_plain: _, ...u }) => u)
}

export async function getOwnerships(): Promise<Ownership[]> {
  await mockNetworkDelay()
  return db.snapshot().ownerships
}

export async function activateUser(
  userId: string,
  assignments: { unitId: string; relationshipType: Ownership['relationship_type'] }[],
): Promise<void> {
  await mockNetworkDelay()
  db.update('users', (items) =>
    items.map((u) => (u.id === userId ? { ...u, status: 'ACTIVE' as const } : u)),
  )
  const now = new Date().toISOString().slice(0, 10)
  const newOwnerships: Ownership[] = assignments.map(({ unitId, relationshipType }) => ({
    id: newId('own'),
    unit_id: unitId,
    user_id: userId,
    relationship_type: relationshipType,
    start_date: now,
    end_date: null,
    status: 'ACTIVE' as const,
  }))
  db.update('ownerships', (items) => [...items, ...newOwnerships])
}

export async function createBuilding(data: Pick<Building, 'name' | 'type'>): Promise<Building> {
  await mockNetworkDelay()
  const building: Building = { ...data, id: newId('bld'), created_at: new Date().toISOString() }
  db.update('buildings', (items) => [...items, building])
  return building
}

export async function createUnit(data: Omit<Unit, 'id' | 'created_at'>): Promise<Unit> {
  await mockNetworkDelay()
  const unit: Unit = { ...data, id: newId('unit'), created_at: new Date().toISOString() }
  db.update('units', (items) => [...items, unit])
  return unit
}

export async function deleteBuilding(id: string): Promise<void> {
  await mockNetworkDelay()
  db.update('buildings', (items) => items.filter((b) => b.id !== id))
}

export async function deleteUnit(id: string): Promise<void> {
  await mockNetworkDelay()
  db.update('units', (items) => items.filter((u) => u.id !== id))
}
