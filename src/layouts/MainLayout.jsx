import { Outlet } from 'react-router-dom'
import CTASection from '../components/CTASection'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'

function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <CTASection
        title="Start Smart Maternal Care Today"
        description="Empower mothers, doctors, and healthcare systems with connected maternal monitoring and proactive care."
      />
      <Footer />
    </div>
  )
}

export default MainLayout
