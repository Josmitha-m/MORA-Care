import apiClient from './apiClient'

export const notificationsService = {
  mine: async () => (await apiClient.get('/notifications/me')).data,
  markRead: async (notificationId) => (await apiClient.put(`/notifications/${notificationId}/read`)).data,
  markAllRead: async () => (await apiClient.put('/notifications/read-all')).data,
}
