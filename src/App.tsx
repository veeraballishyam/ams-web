import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { FaultSimProvider } from './context/FaultSimContext';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AssetsListPage } from './pages/AssetsListPage';
import { AssetFormPage } from './pages/AssetFormPage';
import { AssetDetailPage } from './pages/AssetDetailPage';
import { CategoriesLocationsPage } from './pages/CategoriesLocationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AllocationsPage } from './pages/AllocationsPage';
import { TransfersPage } from './pages/TransfersPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { LostFoundPage } from './pages/LostFoundPage';
import { QaTestingHubPage } from './pages/QaTestingHubPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />

        {/* Suhas's core pages (all 3 web roles view dashboard, assets, reports) */}
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="assets" element={<AssetsListPage />} />
        <Route path="assets/:id" element={<AssetDetailPage />} />
        <Route path="reports" element={<ReportsPage />} />

        {/* Admin-only pages (Suhas) */}
        <Route
          path="assets/new"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AssetFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="assets/:id/edit"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AssetFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/taxonomy"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <CategoriesLocationsPage />
            </ProtectedRoute>
          }
        />

        {/* Shyam's workflow pages */}
        <Route
          path="allocations"
          element={
            <ProtectedRoute allowedRoles={['COORDINATOR']}>
              <AllocationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="transfers"
          element={
            <ProtectedRoute allowedRoles={['COORDINATOR']}>
              <TransfersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="maintenance"
          element={
            <ProtectedRoute allowedRoles={['COORDINATOR']}>
              <MaintenancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="approvals"
          element={
            <ProtectedRoute allowedRoles={['APPROVER', 'COORDINATOR']}>
              <ApprovalsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="lost"
          element={
            <ProtectedRoute allowedRoles={['COORDINATOR']}>
              <LostFoundPage />
            </ProtectedRoute>
          }
        />

        {/* QA, Failure Simulator & Security Hub */}
        <Route path="qa" element={<QaTestingHubPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <FaultSimProvider>
          <ToastProvider>
            <BrowserRouter>
              <AuthProvider>
                <AppRoutes />
              </AuthProvider>
            </BrowserRouter>
          </ToastProvider>
        </FaultSimProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
