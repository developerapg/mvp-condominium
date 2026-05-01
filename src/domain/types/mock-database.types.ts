export type UserRole = 'ADMIN' | 'OWNER'
export type UserStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED'
export type RelationshipType = 'OWNER' | 'TENANT' | 'RESIDENT'

export interface User {
  id: string
  email: string
  name: string
  role: UserRole
  status: UserStatus
  password_plain: string
  phone?: string
  document_number?: string
  self_declared_type?: RelationshipType
  reason?: string
  custom_fields?: FieldDefinition[]
  created_at: string
}

export type BuildingType = 'TOWER' | 'BLOCK'

export interface Building {
  id: string
  name: string
  type: BuildingType
  created_at: string
}

export type UnitType = 'APARTMENT' | 'PARKING' | 'STORAGE'

export interface Unit {
  id: string
  building_id: string
  identifier: string
  full_name: string
  type: UnitType
  area_m2?: number
  coefficient?: number
  custom_fields?: FieldDefinition[]
  created_at: string
}

export interface Ownership {
  id: string
  unit_id: string
  user_id: string
  relationship_type: RelationshipType
  start_date: string
  end_date: string | null
  status: 'ACTIVE' | 'INACTIVE'
}

export type OperatingHourDay = { open: string; close: string } | 'CLOSED'

export type FieldType = 'text' | 'number' | 'boolean' | 'select'
export type ApprovalMode = 'AUTO' | 'MANUAL'
export type ConcurrentMode = 'EXCLUSIVE' | 'SHARED' | 'SHARED_CAPPED'

export interface FieldDefinition {
  key: string
  label: string
  type: FieldType
  options?: string[]
  required: boolean
  placeholder?: string
}

export interface CommonArea {
  id: string
  name: string
  description: string
  capacity: number
  rental_cost: number
  deposit_required: number
  requires_deposit: boolean
  cleanup_time_minutes: number
  max_reservations_per_unit_monthly: number
  max_reservations_per_unit_daily: number
  max_reservations_per_unit_weekly: number
  max_consecutive_hours: number
  approval_mode: ApprovalMode
  concurrent_mode: ConcurrentMode
  custom_fields: FieldDefinition[]
  operating_hours: {
    monday: OperatingHourDay
    tuesday: OperatingHourDay
    wednesday: OperatingHourDay
    thursday: OperatingHourDay
    friday: OperatingHourDay
    saturday: OperatingHourDay
    sunday: OperatingHourDay
  }
  status: 'ACTIVE' | 'MAINTENANCE'
  created_at: string
}

export type ReservationStatus =
  | 'PENDING_DEPOSIT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'

export type DepositStatus = 'PENDING' | 'RECEIVED' | 'RETURNED' | 'RETAINED'

export interface Reservation {
  id: string
  area_id: string
  unit_id: string
  user_id: string
  requested_at: string
  start_datetime: string
  end_datetime: string
  status: ReservationStatus
  attendees: number
  custom_field_values?: Record<string, string>
  deposit_receipt_url?: string
  deposit_receipt_uploaded_at?: string
  deposit_status?: DepositStatus
  approved_by?: string
  approved_at?: string
  rejected_reason?: string
  cancelled_at?: string
  notes?: string
}

export interface AreaBlock {
  id: string
  area_id: string
  reason: string
  start_datetime: string
  end_datetime: string
  created_by: string
  created_at: string
}

export type PqrPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
export type PqrCategoryType =
  | 'EMERGENCY'
  | 'COMPLAINT_URGENT'
  | 'COMPLAINT'
  | 'REQUEST'
  | 'SUGGESTION'

export interface PqrCategory {
  id: string
  type: PqrCategoryType
  name: string
  sla_hours: number
  priority: PqrPriority
}

export type PqrStatus =
  | 'OPEN'
  | 'IN_REVIEW'
  | 'PENDING_OWNER'
  | 'RESOLVED_PENDING_ACCEPTANCE'
  | 'CLOSED'
  | 'FORCE_CLOSED'

export interface PqrTicket {
  id: string
  user_id: string
  unit_id: string
  category_id: string
  subject: string
  description: string
  status: PqrStatus
  priority: PqrPriority
  custom_field_values?: Record<string, string>
  created_at: string
  sla_deadline: string
  assigned_to?: string
  rejection_count: number
  csat_rating?: number
  closed_at?: string
}

export type MessageType = 'USER_MESSAGE' | 'SYSTEM_EVENT'
export type SenderRole = 'ADMIN' | 'OWNER' | 'SYSTEM'

export interface PqrMessage {
  id: string
  ticket_id: string
  sender_id: string
  sender_role: SenderRole
  message_type: MessageType
  content: string
  attachments?: string[]
  created_at: string
  read_at?: string
}

export interface PqrAttachment {
  id: string
  ticket_id: string
  message_id?: string
  filename: string
  mime_type: string
  data_base64: string
  created_at: string
}

export interface PqrSurvey {
  id: string
  ticket_id: string
  user_id: string
  rating: number
  comment?: string
  created_at: string
}

export interface MockDatabase {
  users: User[]
  buildings: Building[]
  units: Unit[]
  ownerships: Ownership[]
  common_areas: CommonArea[]
  reservations: Reservation[]
  area_blocks: AreaBlock[]
  pqr_categories: PqrCategory[]
  pqr_tickets: PqrTicket[]
  pqr_messages: PqrMessage[]
  pqr_attachments: PqrAttachment[]
  pqr_surveys: PqrSurvey[]
}
