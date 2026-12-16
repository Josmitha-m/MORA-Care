import axios from 'axios'
import api, { normalizedBase } from './api'
import { tokenStorage } from '../utils/tokenStorage'

let isRefreshing = false
let queue = []

const resolveQueue = (token) => {
  queue.forEach((cb) => cb(token))
  queue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status !== 401 || original?._retry) return Promise.reject(error)
    if (isRefreshing) {
      return new Promise((resolve) => {
        queue.push((token) => {
          original.headers.Authorization = `Bearer ${token}`
          resolve(api(original))
        })
      })
    }
    original._retry = true
    isRefreshing = true
    try {
      const refreshToken = tokenStorage.getRefreshToken()
      if (!refreshToken) throw new Error('No refresh token')
      const { data } = await axios.post(`${normalizedBase}/auth/refresh-token`, { refresh_token: refreshToken })
      tokenStorage.setAccessToken(data.access_token)
      resolveQueue(data.access_token)
      original.headers.Authorization = `Bearer ${data.access_token}`
      return api(original)
    } catch (refreshError) {
      tokenStorage.clear()
      const onPatientSite = typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard/patient')
      if (!onPatientSite) window.location.href = '/login'
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  },
)

export default api
