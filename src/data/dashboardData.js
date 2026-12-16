import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Calendar,
  ClipboardList,
  CreditCard,
  FileText,
  HeartPulse,
  LayoutDashboard,
  MessageCircle,
  MonitorSmartphone,
  Settings,
  ShieldAlert,
  Stethoscope,
  UserRound,
  Users,
  Waves,
} from 'lucide-react'

export const dashboardMenus = {
  patient: [
    { label: 'Dashboard', path: '/dashboard/patient', icon: LayoutDashboard },
    { label: 'Monitoring', path: '/dashboard/patient/monitoring', icon: Activity },
    { label: 'Reminder', path: '/dashboard/patient/reminder', icon: Bell },
    { label: 'Alerts', path: '/dashboard/patient/alerts', icon: ShieldAlert },
    { label: 'Reports', path: '/dashboard/patient/reports', icon: FileText },
    { label: 'Doctor Chat', path: '/dashboard/patient/chat', icon: MessageCircle },
    { label: 'Profile', path: '/dashboard/patient/profile', icon: UserRound },
    { label: 'Settings', path: '/dashboard/patient/settings', icon: Settings },
  ],
  doctor: [
    { label: 'Dashboard', path: '/dashboard/doctor', icon: LayoutDashboard },
    { label: 'Patients', path: '/dashboard/doctor/patients', icon: Users },
    { label: 'Chat', path: '/dashboard/doctor/chat', icon: MessageCircle },
    { label: 'Fix Appointment', path: '/dashboard/doctor/fix-appointment', icon: Calendar },
    { label: 'Diet Suggestions', path: '/dashboard/doctor/diet-suggestions', icon: ClipboardList },
    { label: 'Alerts', path: '/dashboard/doctor/alerts', icon: ShieldAlert },
    { label: 'Appointments', path: '/dashboard/doctor/appointments', icon: Calendar },
    { label: 'Reports', path: '/dashboard/doctor/reports', icon: FileText },
    { label: 'Profile', path: '/dashboard/doctor/profile', icon: UserRound },
    { label: 'Settings', path: '/dashboard/doctor/settings', icon: Settings },
  ],
  postpartum: [
    { label: 'Dashboard', path: '/dashboard/postpartum', icon: LayoutDashboard },
    { label: 'Recovery', path: '/dashboard/postpartum/recovery', icon: HeartPulse },
    { label: 'Alerts', path: '/dashboard/postpartum/alerts', icon: AlertTriangle },
    { label: 'Doctor Support', path: '/dashboard/postpartum/support', icon: Stethoscope },
    { label: 'Profile', path: '/dashboard/postpartum/profile', icon: UserRound },
    { label: 'Settings', path: '/dashboard/postpartum/settings', icon: Settings },
  ],
  admin: [
    { label: 'Dashboard', path: '/dashboard/admin', icon: LayoutDashboard },
    { label: 'Doctors', path: '/dashboard/admin/doctors', icon: Stethoscope },
    { label: 'Devices', path: '/dashboard/admin/devices', icon: MonitorSmartphone },
    { label: 'Analytics', path: '/dashboard/admin/analytics', icon: BarChart3 },
    { label: 'Billing', path: '/dashboard/admin/billing', icon: CreditCard },
    { label: 'Profile', path: '/dashboard/admin/profile', icon: UserRound },
    { label: 'Settings', path: '/dashboard/admin/settings', icon: Settings },
  ],
  phc: [
    { label: 'Dashboard', path: '/dashboard/phc', icon: LayoutDashboard },
    { label: 'Mothers', path: '/dashboard/phc/mothers', icon: UserRound },
    { label: 'Alerts', path: '/dashboard/phc/alerts', icon: ShieldAlert },
    { label: 'Visits', path: '/dashboard/phc/visits', icon: Calendar },
    { label: 'Reports', path: '/dashboard/phc/reports', icon: ClipboardList },
    { label: 'Profile', path: '/dashboard/phc/profile', icon: UserRound },
    { label: 'Settings', path: '/dashboard/phc/settings', icon: Settings },
  ],
}

export const trendData = [
  { name: 'Mon', heart: 76, spo2: 98, recovery: 62, visits: 5, revenue: 4.2 },
  { name: 'Tue', heart: 79, spo2: 97, recovery: 64, visits: 4, revenue: 5.1 },
  { name: 'Wed', heart: 77, spo2: 98, recovery: 68, visits: 6, revenue: 4.8 },
  { name: 'Thu', heart: 80, spo2: 99, recovery: 71, visits: 7, revenue: 5.8 },
  { name: 'Fri', heart: 78, spo2: 98, recovery: 74, visits: 8, revenue: 6.4 },
  { name: 'Sat', heart: 77, spo2: 98, recovery: 76, visits: 5, revenue: 6.2 },
  { name: 'Sun', heart: 78, spo2: 98, recovery: 78, visits: 4, revenue: 6.8 },
]

export const patientRows = [
  { id: 'MC-P-1021', name: 'Priya', week: 28, risk: 'Low', sync: '2m ago' },
  { id: 'MC-P-1032', name: 'Kavya', week: 31, risk: 'Medium', sync: '6m ago' },
  { id: 'MC-P-1044', name: 'Meena', week: 35, risk: 'High', sync: '1m ago' },
  { id: 'MC-P-1048', name: 'Anitha', week: 22, risk: 'Low', sync: '4m ago' },
]

export const doctorRows = [
  { id: 'DOC-1001', name: 'Dr. Sharma', specialty: 'OBG', active: 48, status: 'Active' },
  { id: 'DOC-1002', name: 'Dr. Priya', specialty: 'Maternal Medicine', active: 37, status: 'Active' },
]

export const deviceRows = [
  { id: 'MC-BELT-1001', firmware: 'v2.5.1', user: 'Priya', battery: '84%' },
  { id: 'MC-BELT-1012', firmware: 'v2.5.1', user: 'Kavya', battery: '67%' },
  { id: 'MC-BELT-1033', firmware: 'v2.4.9', user: 'Unassigned', battery: '15%' },
  { id: 'MC-BELT-1042', firmware: 'v2.5.0', user: 'Anitha', battery: '92%' },
]

export const pieRiskData = [
  { name: 'Low', value: 61, fill: '#22C55E' },
  { name: 'Moderate', value: 27, fill: '#F59E0B' },
  { name: 'High', value: 12, fill: '#EF4444' },
]

export const alertFeed = [
  { id: 1, title: 'Meena BP spike detected', level: 'danger', time: '2 min ago' },
  { id: 2, title: 'Kavya missed medication reminder', level: 'warning', time: '12 min ago' },
  { id: 3, title: 'Priya vitals stable after review', level: 'success', time: '20 min ago' },
]

export const quickWidgets = [
  { title: 'Medication Reminder', value: 'Iron Tablet at 8:00 PM', icon: Bell },
  { title: 'Diet Suggestion', value: 'Protein-rich dinner + hydration', icon: Waves },
]

export const globalNotifications = [
  { id: 1, type: 'alerts', title: 'High BP alert for Priya', time: '2m ago', unread: true },
  { id: 2, type: 'system', title: 'New report generated for Week 28', time: '12m ago', unread: true },
  { id: 3, type: 'alerts', title: 'Device battery low: MC-BELT-1033', time: '20m ago', unread: false },
  { id: 4, type: 'messages', title: 'Appointment reminder at 10:30 AM', time: '1h ago', unread: false },
  { id: 5, type: 'alerts', title: 'SOS activated by Meena', time: '2h ago', unread: true },
]
