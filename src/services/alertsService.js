import apiClient from './apiClient'

export const alertsService = {
  me: async () => (await apiClient.get('/alerts/me')).data,
  resolve: async (alertId, resolution_note) =>
    (await apiClient.put(`/alerts/${alertId}/resolve`, { resolution_note })).data,
  escalate: async (alertId, note) => (await apiClient.put(`/alerts/${alertId}/escalate`, { note })).data,
  summary: async () => (await apiClient.get('/alerts/dashboard-summary')).data,
}
