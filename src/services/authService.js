import apiClient from './apiClient'

export const authService = {
  sendOtp: async (phone_number, purpose = 'login') => {
    const { data } = await apiClient.post('/auth/send-otp', { phone_number, purpose })
    return data
  },
  verifyOtp: async (phone_number, otp, purpose = 'login') => {
    const { data } = await apiClient.post('/auth/verify-otp', { phone_number, otp, purpose })
    return data
  },
  signup: async (body) => {
    const { data } = await apiClient.post('/auth/signup', body)
    return data
  },
  login: async ({ phone_number, password, role }) => {
    const { data } = await apiClient.post('/auth/login', { phone_number, password, role })
    return data
  },
  forgotPassword: async (phone_number) => {
    const { data } = await apiClient.post('/auth/forgot-password', { phone_number })
    return data
  },
  resetPassword: async (body) => {
    const { data } = await apiClient.post('/auth/reset-password', body)
    return data
  },
  logout: async (refresh_token) => {
    const { data } = await apiClient.post('/auth/logout', { refresh_token })
    return data
  },
  me: async () => {
    const { data } = await apiClient.get('/auth/me')
    return data
  },
}
