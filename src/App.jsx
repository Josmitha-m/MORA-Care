import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import DashboardLayout from './layouts/DashboardLayout'
import { dashboardMenus } from './data/dashboardData'
import LoadingSkeleton from './components/dashboard/LoadingSkeleton'
import ProtectedRoute, { GuestPatientSession } from './components/ui/ProtectedRoute'

const lazyNamed = (loader, name) => lazy(() => loader().then((module) => ({ default: module[name] })))

const HomePage = lazy(() => import('./pages/HomePage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const FeaturesPage = lazy(() => import('./pages/FeaturesPage'))
const PricingPage = lazy(() => import('./pages/PricingPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const BookDemoPage = lazy(() => import('./pages/BookDemoPage'))
const LoginPortalPage = lazy(() => import('./pages/LoginPortalPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

const PatientDashboardPage = lazyNamed(() => import('./pages/dashboard/patient/PatientPages'), 'PatientDashboardPage')
const PatientMonitoringPage = lazyNamed(() => import('./pages/dashboard/patient/PatientPages'), 'PatientMonitoringPage')
const PatientReminderPage = lazyNamed(() => import('./pages/dashboard/patient/PatientPages'), 'PatientReminderPage')
const PatientAlertsPage = lazyNamed(() => import('./pages/dashboard/patient/PatientPages'), 'PatientAlertsPage')
const PatientReportsPage = lazyNamed(() => import('./pages/dashboard/patient/PatientPages'), 'PatientReportsPage')
const PatientChatPage = lazyNamed(() => import('./pages/dashboard/patient/PatientPages'), 'PatientChatPage')

const DoctorDashboardPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorDashboardPage')
const DoctorPatientsPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorPatientsPage')
const DoctorAlertsPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorAlertsPage')
const DoctorChatPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorChatPage')
const DoctorFixAppointmentPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorFixAppointmentPage')
const DoctorDietSuggestionsPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorDietSuggestionsPage')
const DoctorAppointmentsPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorAppointmentsPage')
const DoctorReportsPage = lazyNamed(() => import('./pages/dashboard/doctor/DoctorPages'), 'DoctorReportsPage')

const PostpartumDashboardPage = lazyNamed(() => import('./pages/dashboard/postpartum/PostpartumPages'), 'PostpartumDashboardPage')
const PostpartumRecoveryPage = lazyNamed(() => import('./pages/dashboard/postpartum/PostpartumPages'), 'PostpartumRecoveryPage')
const PostpartumAlertsPage = lazyNamed(() => import('./pages/dashboard/postpartum/PostpartumPages'), 'PostpartumAlertsPage')
const PostpartumSupportPage = lazyNamed(() => import('./pages/dashboard/postpartum/PostpartumPages'), 'PostpartumSupportPage')

const AdminDashboardPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminDashboardPage')
const AdminDoctorsPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminDoctorsPage')
const AdminPatientsPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminPatientsPage')
const AdminDevicesPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminDevicesPage')
const AdminAlertsPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminAlertsPage')
const AdminReportsPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminReportsPage')
const AdminAnalyticsPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminAnalyticsPage')
const AdminBillingPage = lazyNamed(() => import('./pages/dashboard/admin/AdminPages'), 'AdminBillingPage')

const PhcDashboardPage = lazyNamed(() => import('./pages/dashboard/phc/PhcPages'), 'PhcDashboardPage')
const PhcMothersPage = lazyNamed(() => import('./pages/dashboard/phc/PhcPages'), 'PhcMothersPage')
const PhcAlertsPage = lazyNamed(() => import('./pages/dashboard/phc/PhcPages'), 'PhcAlertsPage')
const PhcVisitsPage = lazyNamed(() => import('./pages/dashboard/phc/PhcPages'), 'PhcVisitsPage')
const PhcReportsPage = lazyNamed(() => import('./pages/dashboard/phc/PhcPages'), 'PhcReportsPage')

const SettingsPage = lazyNamed(() => import('./pages/dashboard/SharedPages'), 'SettingsPage')
const ProfilePage = lazyNamed(() => import('./pages/dashboard/SharedPages'), 'ProfilePage')

function App() {
  return (
    <Suspense fallback={<div className="p-6"><LoadingSkeleton /></div>}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/book-demo" element={<BookDemoPage />} />
          <Route path="/login" element={<LoginPortalPage />} />
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['patient']} allowGuest />}>
          <Route element={<GuestPatientSession />}>
            <Route path="/dashboard/patient" element={<DashboardLayout role="Patient Portal" menuItems={dashboardMenus.patient} showSOS />}>
              <Route index element={<PatientDashboardPage />} />
              <Route path="monitoring" element={<PatientMonitoringPage />} />
              <Route path="reminder" element={<PatientReminderPage />} />
              <Route path="alerts" element={<PatientAlertsPage />} />
              <Route path="reports" element={<PatientReportsPage />} />
              <Route path="chat" element={<PatientChatPage />} />
              <Route path="profile" element={<ProfilePage role="Patient" />} />
              <Route path="settings" element={<SettingsPage role="Patient" />} />
            </Route>
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['doctor']} />}>
          <Route path="/dashboard/doctor" element={<DashboardLayout role="Doctor Portal" menuItems={dashboardMenus.doctor} />}>
          <Route index element={<DoctorDashboardPage />} />
          <Route path="patients" element={<DoctorPatientsPage />} />
          <Route path="chat" element={<DoctorChatPage />} />
          <Route path="fix-appointment" element={<DoctorFixAppointmentPage />} />
          <Route path="diet-suggestions" element={<DoctorDietSuggestionsPage />} />
          <Route path="alerts" element={<DoctorAlertsPage />} />
          <Route path="appointments" element={<DoctorAppointmentsPage />} />
          <Route path="reports" element={<DoctorReportsPage />} />
          <Route path="profile" element={<ProfilePage role="Doctor" />} />
          <Route path="settings" element={<SettingsPage role="Doctor" />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['postpartum']} />}>
          <Route path="/dashboard/postpartum" element={<DashboardLayout role="Postpartum Portal" menuItems={dashboardMenus.postpartum} />}>
          <Route index element={<PostpartumDashboardPage />} />
          <Route path="recovery" element={<PostpartumRecoveryPage />} />
          <Route path="alerts" element={<PostpartumAlertsPage />} />
          <Route path="support" element={<PostpartumSupportPage />} />
          <Route path="profile" element={<ProfilePage role="Postpartum" />} />
          <Route path="settings" element={<SettingsPage role="Postpartum" />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/dashboard/admin" element={<DashboardLayout role="Admin / Hospital Portal" menuItems={dashboardMenus.admin} />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="doctors" element={<AdminDoctorsPage />} />
          <Route path="patients" element={<AdminPatientsPage />} />
          <Route path="devices" element={<AdminDevicesPage />} />
          <Route path="alerts" element={<AdminAlertsPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="analytics" element={<AdminAnalyticsPage />} />
          <Route path="billing" element={<AdminBillingPage />} />
          <Route path="profile" element={<ProfilePage role="Admin" />} />
          <Route path="settings" element={<SettingsPage role="Admin" />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['phc']} />}>
          <Route path="/dashboard/phc" element={<DashboardLayout role="PHC Worker Portal" menuItems={dashboardMenus.phc} />}>
          <Route index element={<PhcDashboardPage />} />
          <Route path="mothers" element={<PhcMothersPage />} />
          <Route path="alerts" element={<PhcAlertsPage />} />
          <Route path="visits" element={<PhcVisitsPage />} />
          <Route path="reports" element={<PhcReportsPage />} />
          <Route path="profile" element={<ProfilePage role="PHC Worker" />} />
          <Route path="settings" element={<SettingsPage role="PHC Worker" />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}

export default App
