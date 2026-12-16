import apiClient from './apiClient'

export const analyticsService = {
  adminDashboard: async () => (await apiClient.get('/analytics/admin/dashboard')).data,
  adminRegional: async () => (await apiClient.get('/analytics/admin/regional')).data,
  adminDeviceUsage: async () => (await apiClient.get('/analytics/admin/device-usage')).data,
  doctorPerformance: async () => (await apiClient.get('/analytics/doctor/performance')).data,
  phcOverview: async () => (await apiClient.get('/analytics/phc/overview')).data,
}
