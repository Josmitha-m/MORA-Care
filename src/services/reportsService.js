import apiClient from './apiClient'

const downloadBlob = async (url, filename) => {
  const response = await apiClient.get(url, { responseType: 'blob' })
  const href = window.URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(href)
}

export const reportsService = {
  patientWeekly: async () => (await apiClient.get('/reports/patient/me/weekly')).data,
  doctorSummary: async () => (await apiClient.get('/reports/doctor/summary')).data,
  adminHospital: async () => (await apiClient.get('/reports/admin/hospital')).data,
  downloadPatientPdf: async (patientId) => downloadBlob(`/reports/pdf/patient/${patientId}`, 'patient_report.pdf'),
  downloadDoctorSummaryPdf: async () => downloadBlob('/reports/pdf/doctor-summary', 'doctor_summary.pdf'),
  downloadHospitalPdf: async () => downloadBlob('/reports/pdf/hospital', 'hospital_report.pdf'),
  generatePatientReport: async () => (await apiClient.get('/reports/generate')).data,
  downloadGeneratedPatientReport: async (reportId) =>
    downloadBlob(`/reports/download?report_id=${encodeURIComponent(reportId)}`, 'complete_health_report.pdf'),
}
