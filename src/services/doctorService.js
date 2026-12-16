import apiClient from './apiClient'

export const doctorService = {
  dashboardSummary: async () => (await apiClient.get('/doctor/dashboard-summary')).data,
  getPatients: async (params = {}) => (await apiClient.get('/doctor/patients', { params })).data,
  removePatient: async (patientUserId) => (await apiClient.delete(`/doctor/patients/${patientUserId}`)).data,
  getPatientProfile: async (patientUserId) => (await apiClient.get(`/doctor/patient/${patientUserId}`)).data,
  createPatient: async (payload) => (await apiClient.post('/doctor/patients', payload)).data,
  linkPatient: async (patient_id) => {
    const normalizedId = (patient_id || '').trim().toUpperCase()
    return (await apiClient.post('/doctor/link-patient', { patient_id: normalizedId })).data
  },
  linkPostpartum: async (postpartum_id) => {
    const normalizedId = (postpartum_id || '').trim().toUpperCase()
    return (await apiClient.post('/doctor/link-postpartum', { postpartum_id: normalizedId })).data
  },
  getAppointments: async () => (await apiClient.get('/doctor/appointments')).data,
  fixAppointment: async (payload) => (await apiClient.post('/doctor/fix-appointments', payload)).data,
  addDietSuggestion: async (payload) => (await apiClient.post('/doctor/diet-suggestions', payload)).data,
  getVitalsSummary: async () => (await apiClient.get('/doctor/vitals-summary')).data,
  getRiskDistribution: async () => (await apiClient.get('/doctor/risk-distribution')).data,
  getAlerts: async () => (await apiClient.get('/alerts/me')).data,
  getReport: async () => (await apiClient.get('/reports/doctor/summary')).data,
}
