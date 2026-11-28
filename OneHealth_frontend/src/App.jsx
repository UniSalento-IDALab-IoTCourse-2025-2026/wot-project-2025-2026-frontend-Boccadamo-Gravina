import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import NotificationToast from './components/common/NotificationToast'
import ProtectedRoute from './components/common/ProtectedRoute'
import Spinner from './components/common/Spinner'
import { ROUTES } from './constants/routes'

import Home from './pages/Home'
import Page403 from './pages/Page403'
import Page404 from './pages/Page404'

const QuestionnairePage = lazy(() => import('./pages/citizen/QuestionnairePage'))
// const WhatIfPage = lazy(() => import('./pages/WhatIfPage'))
const SensorsAdminPage = lazy(() => import('./pages/admin/SensorsAdminPage'))
const ServicesAdminPage = lazy(() => import('./pages/admin/ServicesAdminPage'))
// const NotificationsAdminPage = lazy(() => import('./pages/admin/NotificationsAdminPage'))
// const HistoryAdminPage = lazy(() => import('./pages/admin/HistoryAdminPage'))

export default function App() {
  return (
    <AppShell>
      <NotificationToast />
      <Suspense fallback={<Spinner />}>
        <Routes>
          {/* Pubbliche */}
          <Route path={ROUTES.home} element={<Home />} />
          <Route path={ROUTES.accessDenied} element={<Page403 />} />

          {/* Solo CITIZEN */}
          <Route element={<ProtectedRoute allowedRoles={['CITIZEN']} />}>
            <Route path={ROUTES.questionnaire} element={<QuestionnairePage />} />
          </Route>

          {/* Solo ADMIN */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path={ROUTES.admin.sensors} element={<SensorsAdminPage />} />            
            <Route path={ROUTES.admin.services} element={<ServicesAdminPage />} />
            {/* <Route path={ROUTES.whatIf} element={<WhatIfPage />} />
            <Route path={ROUTES.admin.notifications} element={<NotificationsAdminPage />} />
            <Route path={ROUTES.admin.history} element={<HistoryAdminPage />} /> */}
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Page404 />} />
        </Routes>
      </Suspense>
    </AppShell>
  )
}