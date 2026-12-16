import apiClient from './apiClient'

export const adminService = {
  dashboardSummary: async () => (await apiClient.get('/admin/dashboard-summary')).data,
  analyticsDashboard: async () => (await apiClient.get('/analytics/admin/dashboard')).data,
  hospitalReport: async () => (await apiClient.get('/reports/admin/hospital')).data,
  doctors: async (params = {}) => (await apiClient.get('/admin/doctors', { params })).data,
  linkDoctorById: async (payload) => (await apiClient.post('/admin/doctors/link', payload)).data,
  unlinkDoctor: async (doctorUserId) => (await apiClient.delete(`/admin/doctors/${doctorUserId}/link`)).data,
  unlinkPatient: async (payload) => (await apiClient.post('/admin/patients/unlink', payload)).data,
  patients: async (params = {}) => (await apiClient.get('/admin/patients', { params })).data,
  alerts: async (params = {}) => (await apiClient.get('/admin/alerts', { params })).data,
  devices: async (params = {}) => (await apiClient.get('/admin/devices', { params })).data,
  analytics: async () => (await apiClient.get('/admin/analytics')).data,
}
