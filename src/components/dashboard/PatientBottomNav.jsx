import { Activity, AlertTriangle, House, MessageCircle, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const links = [
  { to: '/dashboard/patient', icon: House, label: 'Home' },
  { to: '/dashboard/patient/monitoring', icon: Activity, label: 'Monitoring' },
  { to: '/dashboard/patient/alerts', icon: AlertTriangle, label: 'Alerts' },
  { to: '/dashboard/patient/chat', icon: MessageCircle, label: 'Chat' },
  { to: '/dashboard/patient/settings', icon: Settings, label: 'Settings' },
]

function PatientBottomNav() {
  return (
    <nav className="fixed bottom-3 left-3 right-3 z-40 rounded-2xl border border-white/40 bg-white/85 p-2 shadow-soft backdrop-blur-xl lg:hidden">
      <ul className="grid grid-cols-5">
        {links.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center rounded-xl py-2 text-[11px] font-medium ${
                  isActive ? 'bg-blue-50 text-slate-900' : 'text-slate-500'
                }`
              }
            >
              <link.icon size={16} />
              <span>{link.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default PatientBottomNav
