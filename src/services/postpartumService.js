import apiClient from './apiClient'

export const postpartumService = {
  getDashboard: async () => (await apiClient.get('/postpartum/dashboard')).data,
  getProfile: async () => (await apiClient.get('/postpartum/profile')).data,
  updateProfile: async (payload) => (await apiClient.put('/postpartum/profile', payload)).data,
  updateDaysPostpartum: async (payload) => (await apiClient.put('/postpartum/days-postpartum', payload)).data,
}
