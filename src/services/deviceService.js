import apiClient from './apiClient'

export const deviceService = {
  list: async () => (await apiClient.get('/device/list')).data,
  register: async (payload) => (await apiClient.post('/device/register', payload)).data,
  assign: async (payload) => (await apiClient.post('/device/assign', payload)).data,
  unassign: async (payload) => (await apiClient.post('/device/unassign', payload)).data,
}
