import axios from 'axios'
import { tokenStorage } from '../utils/tokenStorage'

const API_BASE = import.meta.env.VITE_API_URL?.trim()
  ? import.meta.env.VITE_API_URL.trim()
  : 'http://localhost:5000/api'

const normalizedBase = API_BASE.endsWith('/api') ? API_BASE : `${API_BASE}/api`

const api = axios.create({
  baseURL: normalizedBase,
  timeout: 8000,
})

api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moracare:network', { detail: { offline: false } }))
    }
    return response
  },
  (error) => {
    if (!error.response && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moracare:network', { detail: { offline: true } }))
    }
    return Promise.reject(error)
  },
)

export { normalizedBase }
export default api
