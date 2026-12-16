import apiClient from './apiClient'

export const messagesService = {
  listThreads: async () => (await apiClient.get('/messages/threads')).data,
  listForPatient: async (patientUserId) => (await apiClient.get(`/messages/${patientUserId}`)).data,
  sendToPatient: async (patientUserId, body) => (await apiClient.post(`/messages/${patientUserId}`, { body })).data,
  clearForPatient: async (patientUserId) => (await apiClient.delete(`/messages/${patientUserId}`)).data,
}
