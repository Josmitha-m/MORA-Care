import { motion } from 'framer-motion'
import { Outlet, useLocation } from 'react-router-dom'
import PatientBottomNav from '../components/dashboard/PatientBottomNav'
import Sidebar from '../components/dashboard/Sidebar'
import TopNavbar from '../components/dashboard/TopNavbar'

function DashboardLayout({ role = 'Role Dashboard', menuItems = [], showSOS = false }) {
  const location = useLocation()
  const isPatient = location.pathname.startsWith('/dashboard/patient')

  return (
    <div className="min-h-screen bg-surface">
      <Sidebar roleLabel={role} items={menuItems} />
      <div className="lg:pl-72">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto max-w-[1600px] p-4 pb-24 pt-16 lg:p-6 lg:pb-6 lg:pt-6"
        >
          <TopNavbar showSOS={showSOS} />
          <div className="mt-5">
            <Outlet />
          </div>
        </motion.div>
      </div>
      {isPatient ? <PatientBottomNav /> : null}
    </div>
  )
}

export default DashboardLayout
