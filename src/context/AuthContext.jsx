import { createContext, useContext, useMemo, useState } from 'react'
import { authService } from '../services/authService'
import { tokenStorage } from '../utils/tokenStorage'

export const GUEST_PATIENT = {
  id: 'guest-patient',
  role: 'patient',
  full_name: 'Guest Patient',
  unique_id: 'PAT-GUEST-0000',
  phone_number: '',
  is_guest: true,
}

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(tokenStorage.getUser())
  const [loading, setLoading] = useState(false)

  const setAuthFromPayload = (data) => {
    if (data?.access_token) tokenStorage.setAccessToken(data.access_token)
    if (data?.refresh_token) tokenStorage.setRefreshToken(data.refresh_token)
    if (data?.user) {
      tokenStorage.setUser(data.user)
      setUser(data.user)
    }
    return data?.user
  }

  const login = async ({ phone, password, role }) => {
    setLoading(true)
    try {
      const data = await authService.login({ phone_number: phone, password, role })
      return setAuthFromPayload(data)
    } finally {
      setLoading(false)
    }
  }

  const signup = async (body) => {
    setLoading(true)
    try {
      const data = await authService.signup(body)
      return setAuthFromPayload(data)
    } finally {
      setLoading(false)
    }
  }

  const loginWithOtp = async (phone, otp) => {
    setLoading(true)
    try {
      const data = await authService.verifyOtp(phone, otp, 'login')
      return setAuthFromPayload(data)
    } finally {
      setLoading(false)
    }
  }

  const sendOtp = (phone, purpose = 'login') => authService.sendOtp(phone, purpose)

  const logout = async () => {
    const refreshToken = tokenStorage.getRefreshToken()
    if (refreshToken) {
      try {
        await authService.logout(refreshToken)
      } catch {
        // ignore
      }
    }
    tokenStorage.clear()
    setUser(null)
  }

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user) && !user.is_guest,
      isGuest: Boolean(user?.is_guest),
      loading,
      login,
      signup,
      sendOtp,
      loginWithOtp,
      logout,
      setUser,
    }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
