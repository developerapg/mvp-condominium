import type { MockDatabase } from '@/domain/types/mock-database.types'
import { getSeedDatabase } from './get-seed-database'

const DB_KEY = 'condominium_mock_db'

class MockLocalRepository {
  private load(): MockDatabase {
    const raw = localStorage.getItem(DB_KEY)
    if (!raw) {
      const seed = getSeedDatabase()
      this.save(seed)
      return seed
    }
    const stored = JSON.parse(raw) as MockDatabase
    const seed = getSeedDatabase()

    return {
      users: stored.users.map(u => ({ ...seed.users.find(su => su.id === u.id), ...u })),
      buildings: stored.buildings.map(b => ({ ...seed.buildings.find(sb => sb.id === b.id), ...b })),
      units: stored.units.map(u => ({ ...seed.units.find(su => su.id === u.id), ...u })),
      ownerships: stored.ownerships.map(o => ({ ...seed.ownerships.find(so => so.id === o.id), ...o })),
      common_areas: stored.common_areas.map(a => ({ ...seed.common_areas.find(sa => sa.id === a.id), ...a })),
      reservations: stored.reservations.map(r => ({ ...seed.reservations.find(sr => sr.id === r.id), ...r })),
      area_blocks: stored.area_blocks,
      pqr_categories: stored.pqr_categories,
      pqr_tickets: stored.pqr_tickets,
      pqr_messages: stored.pqr_messages,
      pqr_attachments: stored.pqr_attachments,
      pqr_surveys: stored.pqr_surveys,
    }
  }

  private save(db: MockDatabase): void {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  }

  snapshot(): MockDatabase {
    return this.load()
  }

  update<K extends keyof MockDatabase>(
    key: K,
    updater: (items: MockDatabase[K]) => MockDatabase[K],
  ): void {
    const database = this.load()
    database[key] = updater(database[key])
    this.save(database)
  }

  reset(): void {
    localStorage.removeItem(DB_KEY)
    this.load()
  }
}

export const db = new MockLocalRepository()
