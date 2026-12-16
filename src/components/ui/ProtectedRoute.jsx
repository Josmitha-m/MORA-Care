import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { GUEST_PATIENT, useAuth } from '../../context/AuthContext'

function ProtectedRoute({ allowedRoles = [], allowGuest = false }) {
  const { user, isAuthenticated } = useAuth()

  if (!isAuthenticated) {
    if (allowGuest) return <Outlet />
    return <Navigate to="/login" replace />
  }

  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

export function GuestPatientSession() {
  const { user, setUser } = useAuth()

  useEffect(() => {
    if (!user) setUser(GUEST_PATIENT)
  }, [user, setUser])

  return <Outlet />
}

export default ProtectedRoute
