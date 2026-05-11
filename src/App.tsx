import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import { db } from '@/mocks/mock-local-repository'
import AppShellLayout from '@/layouts/app-shell-layout'
import LoginPage from '@/pages/login-page'
import RegisterPage from '@/pages/register-page'
import DashboardPage from '@/pages/dashboard-page'
import BuildingsPage from '@/pages/core/buildings-page'
import UnitsPage from '@/pages/core/units-page'
import UnitDetailPage from '@/pages/core/unit-detail-page'
import UsersPage from '@/pages/core/users-page'
import AreasPage from '@/pages/areas/areas-page'
import NewReservationPage from '@/pages/reservations/new-reservation-page'
import MyReservationsPage from '@/pages/reservations/my-reservations-page'
import ReservationDetailPage from '@/pages/reservations/reservation-detail-page'
import ReservationQueuePage from '@/pages/admin/reservation-queue-page'
import CommonAreasAdminPage from '@/pages/admin/common-areas-admin-page'
import PqrListPage from '@/pages/pqr/pqr-list-page'
import PqrNewPage from '@/pages/pqr/pqr-new-page'
import PqrDetailPage from '@/pages/pqr/pqr-detail-page'
import PqrAdminDashboard from '@/pages/admin/pqr-admin-dashboard'
import PqrAdminDetail from '@/pages/admin/pqr-admin-detail'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.userId)
  if (!userId) return <Navigate to="/login" replace />
  return <>{children}</>
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.userId)
  const user = db.snapshot().users.find((u) => u.id === userId)
  if (user?.role !== 'ADMIN') return <Navigate to="/app" replace />
  return <>{children}</>
}

function OwnerRoute({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.userId)
  const user = db.snapshot().users.find((u) => u.id === userId)
  if (user?.role === 'ADMIN') return <Navigate to="/app" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppShellLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          {/* Módulo 1 — Core */}
          <Route path="core/buildings" element={<BuildingsPage />} />
          <Route path="core/units" element={<UnitsPage />} />
          <Route path="core/units/:unitId" element={<UnitDetailPage />} />
          <Route path="core/users" element={<UsersPage />} />
          {/* Módulo 2 — solo propietarios/residentes/arrendatarios */}
          <Route path="areas" element={<OwnerRoute><AreasPage /></OwnerRoute>} />
          <Route path="reservations" element={<OwnerRoute><MyReservationsPage /></OwnerRoute>} />
          <Route path="reservations/new" element={<OwnerRoute><NewReservationPage /></OwnerRoute>} />
          <Route path="reservations/:id" element={<OwnerRoute><ReservationDetailPage /></OwnerRoute>} />
          {/* Módulo 2 — solo admin */}
          <Route path="admin/reservations" element={<AdminRoute><ReservationQueuePage /></AdminRoute>} />
          <Route path="admin/reservations/:id" element={<AdminRoute><ReservationDetailPage /></AdminRoute>} />
          <Route path="admin/areas" element={<AdminRoute><CommonAreasAdminPage /></AdminRoute>} />
          {/* Módulo 3 — PQR para propietarios */}
          <Route path="pqr" element={<OwnerRoute><PqrListPage /></OwnerRoute>} />
          <Route path="pqr/new" element={<OwnerRoute><PqrNewPage /></OwnerRoute>} />
          <Route path="pqr/:ticketId" element={<OwnerRoute><PqrDetailPage /></OwnerRoute>} />
          {/* Módulo 3 — PQR para admin */}
          <Route path="admin/pqr" element={<AdminRoute><PqrAdminDashboard /></AdminRoute>} />
          <Route path="admin/pqr/:ticketId" element={<AdminRoute><PqrAdminDetail /></AdminRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
