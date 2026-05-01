import type { MockDatabase } from '@/domain/types/mock-database.types'
import users from './data/users.json'
import buildings from './data/buildings.json'
import units from './data/units.json'
import ownerships from './data/ownerships.json'
import commonAreas from './data/common-areas.json'
import reservations from './data/reservations.json'
import areaBlocks from './data/area-blocks.json'
import pqrCategories from './data/pqr-categories.json'
import pqrTickets from './data/pqr-tickets.json'
import pqrMessages from './data/pqr-messages.json'
import pqrAttachments from './data/pqr-attachments.json'
import pqrSurveys from './data/pqr-surveys.json'

export function getSeedDatabase(): MockDatabase {
  return {
    users: users as MockDatabase['users'],
    buildings: buildings as MockDatabase['buildings'],
    units: units as MockDatabase['units'],
    ownerships: ownerships as MockDatabase['ownerships'],
    common_areas: commonAreas as MockDatabase['common_areas'],
    reservations: reservations as MockDatabase['reservations'],
    area_blocks: areaBlocks as MockDatabase['area_blocks'],
    pqr_categories: pqrCategories as MockDatabase['pqr_categories'],
    pqr_tickets: pqrTickets as MockDatabase['pqr_tickets'],
    pqr_messages: pqrMessages as MockDatabase['pqr_messages'],
    pqr_attachments: pqrAttachments as MockDatabase['pqr_attachments'],
    pqr_surveys: pqrSurveys as MockDatabase['pqr_surveys'],
  }
}
