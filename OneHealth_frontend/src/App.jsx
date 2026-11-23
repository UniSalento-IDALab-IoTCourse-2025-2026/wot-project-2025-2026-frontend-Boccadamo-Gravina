import { lazy, Suspense } from 'react';

import { Route, Routes } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import NotificationToast from './components/common/NotificationToast'
import ProtectedRoute from './components/common/ProtectedRoute'

import Home from './pages/Home'
import Page403 from './pages/Page403'
import Page404 from './pages/Page404'
import Spinner from './components/common/Spinner';

// const ProfilePage = lazy(() => import('./pages/ProfilePage'))


export default function App() {
  return (
    <>
      <Navbar />
      <NotificationToast />
      <Suspense fallback={<Spinner/>}>
      <Routes>
        {/* Pubbliche */}
        <Route path="/" element={<Home />} />
        {/* <Route path="/profile/:id" element={<ProfilePage />} /> */}
        <Route path="/access-denied" element={<Page403 />} />

        {/* Autenticati */}
        <Route element={<ProtectedRoute allowedRoles={['CITIZEN', 'ADMIN']} />}>

        </Route>

        {/* Solo CITIZEN */}
        <Route element={<ProtectedRoute allowedRoles={['CITIZEN']} />}>

        </Route>

        {/* Solo ADMIN */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>

        </Route>


        {/* Fallback */}
        <Route path="*" element={<Page404 />} />
      </Routes>
      </Suspense>
    </>
  )
}
