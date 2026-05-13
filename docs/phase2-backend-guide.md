# Guía de Implementación — Transición a Fase 2 (Backend Real)

## Propósito

Este documento guía la migración del MVP (mock frontend) a una arquitectura de **producción con backend real**. Se enfatiza el **mínimo cambio en la capa de presentación** (Pages y Components).

---

## Estrategia General

### Principio de No Tocar la UI

```
┌─────────────────────────────────────┐
│  Pages & Components (React)         │  ← SIN CAMBIOS (idealmente)
│  /pages, /components                │
├─────────────────────────────────────┤
│  Services API Calls (reemplazar)    │  ← REESCRIBIR
│  /services                          │
├─────────────────────────────────────┤
│  MockLocalRepository → API Client   │  ← ELIMINAR
│  └── REST / GraphQL Client          │
├─────────────────────────────────────┤
│  Backend Real (Node.js + DB)        │  ← CREAR
│  Express/Fastify + PostgreSQL       │
└─────────────────────────────────────┘
```

**Si la capa de servicios está bien diseñada, los Pages no notarán el cambio.**

---

## Paso 1: Preparación (1-2 semanas)

### 1.1. Definición de Especificación OpenAPI/GraphQL

Documentar todas las rutas actuales como especificación:

```typescript
// Ejemplo: GET /api/users
export interface GetUsersRequest {}
export interface GetUsersResponse {
  users: User[]
}

// Ejemplo: POST /api/reservations
export interface CreateReservationRequest {
  area_id: string
  unit_id: string
  user_id: string
  start_datetime: string
  end_datetime: string
}
export interface CreateReservationResponse {
  reservation: Reservation
}
```

Guardar en `docs/api-spec.md` o usar **Swagger/OpenAPI generator**.

### 1.2. Setup del Backend

```bash
# Node.js project
mkdir condominium-api
cd condominium-api
npm init -y
npm install express cors dotenv
npm install -D typescript ts-node @types/node

# Database
npm install @prisma/client
npm install -D prisma
npx prisma init
```

### 1.3. Setup de Base de Datos

**PostgreSQL schema** (Prisma):

```prisma
// prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id    String  @id @default(cuid())
  email String  @unique
  name  String
  role  String  // 'ADMIN' | 'OWNER'
  // ...
}

model CommonArea {
  id    String  @id @default(cuid())
  name  String
  // ...
}

model Reservation {
  id            String  @id @default(cuid())
  area_id       String
  unit_id       String
  user_id       String
  start_datetime DateTime
  end_datetime  DateTime
  status        String
  // ...
}

// ... más modelos
```

```bash
npx prisma migrate dev --name init
```

---

## Paso 2: Migración de Servicios (2-3 semanas)

### 2.1. Crear API Client

**Nuevo archivo:** `src/services/api-client.ts`

```typescript
// Reemplazar mockNetworkDelay() con fetch real
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001/api'

export const apiClient = {
  async get<T>(path: string): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'GET',
      credentials: 'include', // JWT en httpOnly cookie
      headers: { 'Content-Type': 'application/json' },
    })
    if (!response.ok) throw new Error(`API error: ${response.status}`)
    return response.json()
  },

  async post<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`API error: ${response.status}`)
    return response.json()
  },

  // ... PUT, DELETE
}
```

### 2.2. Reescribir Services

**Antes (Mock):**
```typescript
export async function getUsers(): Promise<User[]> {
  await mockNetworkDelay(200, 500)
  const snapshot = db.snapshot()
  return snapshot.users
}
```

**Después (Real):**
```typescript
export async function getUsers(): Promise<User[]> {
  return apiClient.get<User[]>('/users')
}
```

**Cambios mínimos:**
- ✅ Misma función, mismos tipos, misma firma
- ❌ No buscar en localStorage
- ❌ No simular delay
- ✅ Llamar al apiClient

### 2.3. Manejo de Errores

Actualizar servicios para lanzar excepciones reales:

```typescript
export async function createReservation(data) {
  try {
    return await apiClient.post('/reservations', data)
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Fallo al crear reserva: ${error.message}`)
    }
    throw error
  }
}
```

Los Pages **ya tienen manejo de errores** (`useState([error])`), así que no cambia nada.

---

## Paso 3: Backend API (3-4 semanas)

### 3.1. Express Setup

```typescript
// server.ts
import express from 'express'
import cors from 'cors'
import { PrismaClient } from '@prisma/client'

const app = express()
const prisma = new PrismaClient()

app.use(cors({ 
  origin: 'http://localhost:5173',
  credentials: true,
}))
app.use(express.json())

// Rutas
app.get('/api/users', async (req, res) => {
  const users = await prisma.user.findMany()
  res.json(users)
})

app.post('/api/reservations', async (req, res) => {
  const { area_id, unit_id, user_id, start_datetime, end_datetime } = req.body
  
  // Validar conflictos
  const conflict = await prisma.reservation.findFirst({
    where: {
      area_id,
      status: { in: ['APPROVED', 'PENDING_APPROVAL'] },
      start_datetime: { lt: new Date(end_datetime) },
      end_datetime: { gt: new Date(start_datetime) },
    },
  })
  
  if (conflict) {
    return res.status(409).json({ error: 'Horario ocupado' })
  }

  const reservation = await prisma.reservation.create({
    data: {
      area_id,
      unit_id,
      user_id,
      start_datetime: new Date(start_datetime),
      end_datetime: new Date(end_datetime),
      status: 'PENDING_DEPOSIT', // o 'APPROVED' según deposit
    },
  })

  res.status(201).json(reservation)
})

app.listen(3001, () => console.log('API running on :3001'))
```

### 3.2. Autenticación

Migrar de sessionStorage a JWT:

```typescript
// Backend
import jwt from 'jsonwebtoken'

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body
  const user = await prisma.user.findUnique({ where: { email } })
  
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' })
  }

  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  })

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  })

  res.json({ user })
})
```

```typescript
// Frontend: auth-store.ts ya usa sessionStorage, cambiar a cookie
// (cookies se envían automáticamente con fetch)
const useAuthStore = create<AuthStore>((set) => ({
  userId: null, // Leer de cookie
  setUserId: (id) => set({ userId: id }), // Mantener en caché local
  // ...
}))
```

### 3.3. Validación y Autorización

```typescript
// Middleware de autenticación
function authMiddleware(req, res, next) {
  const token = req.cookies.token
  if (!token) return res.status(401).json({ error: 'Unauthorized' })

  try {
    const { userId } = jwt.verify(token, process.env.JWT_SECRET)
    req.userId = userId
    next()
  } catch {
    res.status(403).json({ error: 'Invalid token' })
  }
}

// Uso
app.post('/api/reservations', authMiddleware, async (req, res) => {
  // req.userId ya está disponible
})
```

---

## Paso 4: Testing (1-2 semanas)

### 4.1. Tests de Integración

```typescript
// test/reservations.test.ts
describe('POST /api/reservations', () => {
  it('crea una reserva sin depósito', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set('Cookie', `token=${validJWT}`)
      .send({
        area_id: 'area_001',
        unit_id: 'unit_001',
        user_id: 'usr_002',
        start_datetime: '2026-05-15T10:00:00Z',
        end_datetime: '2026-05-15T12:00:00Z',
      })

    expect(res.status).toBe(201)
    expect(res.body.status).toBe('APPROVED') // auto-aprobación
  })

  it('rechaza horario ocupado', async () => {
    // Crear primera reserva
    // Intentar solapar
    // Esperar 409 Conflict
  })
})
```

### 4.2. Tests E2E (Cypress)

```typescript
describe('Flujo de reserva', () => {
  it('completa desde catálogo hasta aprobación', () => {
    cy.login('juan.perez@email.com', 'password')
    cy.visit('/app/areas')
    cy.contains('Salón Social').click()
    cy.get('[data-testid="reserve-btn"]').click()
    // ...
  })
})
```

---

## Paso 5: Deploy (1 semana)

### 5.1. Variables de Entorno

```bash
# Frontend (.env)
REACT_APP_API_URL=https://api.condominium.com

# Backend (.env)
DATABASE_URL=postgresql://...
JWT_SECRET=...
NODE_ENV=production
```

### 5.2. Deployment

**Frontend:**
```bash
npm run build
# Deploy a Vercel, Netlify, AWS S3 + CloudFront
```

**Backend:**
```bash
# Railway, Render, AWS EC2, DigitalOcean
# (asegúrate de envs, SSL, CORS)
```

### 5.3. Database Migration

```bash
# Backup de datos mock a PostgreSQL
npx prisma db seed  # Script para cargar seed data inicial

# O manual
npm run db:migrate
npm run db:seed
```

---

## Paso 6: Monitoreo y Mantenimiento (Ongoing)

### 6.1. Logging

```typescript
import winston from 'winston'

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
})

app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`)
  next()
})
```

### 6.2. Monitoreo

Integrar:
- **Sentry** para error tracking
- **New Relic** o **DataDog** para performance
- **LogRocket** para frontend session replay

### 6.3. Versionado de API

```typescript
// Usar prefijo de versión
app.get('/api/v1/users', ...)
app.get('/api/v2/users', ...) // cambios breaking

// O header
// Accept-Version: 1.0
```

---

## Checklist de Migración

### Pre-Migration
- [ ] Especificación OpenAPI/GraphQL completa
- [ ] Base de datos schema en Prisma
- [ ] Backend setup (Express, cors, auth)
- [ ] Tests backend escritos

### Migration
- [ ] Reescribir `src/services/*.ts` para usar API
- [ ] Tests de integración pasando
- [ ] Frontend apunta a `localhost:3001` (desarrollo)
- [ ] E2E tests pasando

### Post-Migration
- [ ] Deploy a staging
- [ ] QA manual completa
- [ ] Rollback plan en caso de issues
- [ ] Monitoring en producción
- [ ] Documentación de API publicada (Swagger)
- [ ] Capacitación del equipo

---

## Cambios Mínimos en Pages

Si todo está bien, los cambios en Pages deberían ser:

```diff
// Antes: usar MockLocalRepository
- const snapshot = db.snapshot()

// Después: solo usar servicios
+ const users = await getUsers()

// Sin otros cambios necesarios
```

---

## Roadmap Completo

| Phase | Timeline | Entregables |
|-------|----------|------------|
| **Phase 1** | Actual | Frontend 100% mock, todas las UIs funcionales |
| **Phase 2** | 4-5 meses | Backend + DB, auth real, pagos, notificaciones |
| **Phase 3** | +3 meses | Módulos PQR avanzados, comunicados, mantenimientos |
| **Phase 4** | +2 meses | Mobile apps (iOS/Android), offline-first |

---

## Referencias Útiles

- [Prisma Docs](https://www.prisma.io/docs/)
- [Express.js Docs](https://expressjs.com/)
- [JWT Best Practices](https://tools.ietf.org/html/rfc7519)
- [API Security](https://owasp.org/www-project-api-security/)

---

**Versión**: 1.0  
**Fecha**: 2026-04-25  
**Autor**: MVP Condominium Team
