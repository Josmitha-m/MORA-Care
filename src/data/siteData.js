import {
  Activity,
  AlertTriangle,
  BarChart3,
  BellRing,
  Building2,
  ClipboardCheck,
  HeartPulse,
  Lock,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react'

export const navLinks = [
  { label: 'Home', path: '/' },
  { label: 'Features', path: '/features' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
]

export const trustedBy = ['Metro Hospitals', 'LifeCare Clinics', 'PHC Connect', 'Rural Mothers NGO', 'CareWave Health']

export const howItWorks = [
  { title: 'Wear MORA Belt', description: 'Comfortable smart wearable designed for maternal and postpartum monitoring.' },
  { title: 'Monitor Health Data', description: 'Track vitals, fetal movement, and postpartum indicators in one dashboard.' },
  { title: 'Receive Smart Alerts', description: 'Get timely alerts for anomalies so doctors and caregivers can act quickly.' },
]

export const keyFeatures = [
  { title: 'Real-time Monitoring', description: 'Continuous maternal health tracking with remote visibility.', icon: Activity },
  { title: 'Emergency SOS', description: 'One-tap emergency escalation for high-risk cases.', icon: AlertTriangle },
  { title: 'OTP Secure Access', description: 'Role-based portal access with verification controls.', icon: Lock },
  { title: 'Doctor Dashboard', description: 'Priority-based dashboards for triage and intervention.', icon: Stethoscope },
  { title: 'Reports & Analytics', description: 'Actionable trends for hospitals and care teams.', icon: BarChart3 },
  { title: 'Rural PHC Support', description: 'Low-friction workflows for field workers and clinics.', icon: Building2 },
]

export const rolePortals = [
  { title: 'Patient', icon: UserRound },
  { title: 'Doctor', icon: Stethoscope },
  { title: 'Postpartum', icon: HeartPulse },
  { title: 'Admin', icon: ShieldCheck },
  { title: 'PHC Worker', icon: Users },
]

export const featureCategories = [
  {
    title: 'Patient Features',
    items: [
      { icon: HeartPulse, label: 'Live maternal vital tracking' },
      { icon: Smartphone, label: 'Simple mobile-first monitoring' },
      { icon: BellRing, label: 'Alert notifications for warning signs' },
    ],
  },
  {
    title: 'Doctor Features',
    items: [
      { icon: Stethoscope, label: 'Priority patient dashboards' },
      { icon: ClipboardCheck, label: 'Clinical notes and timeline context' },
      { icon: AlertTriangle, label: 'Escalation-ready critical alerts' },
    ],
  },
  {
    title: 'Hospital Features',
    items: [
      { icon: Building2, label: 'Multi-unit oversight and utilization' },
      { icon: BarChart3, label: 'Operational analytics and outcomes' },
      { icon: Users, label: 'Role-based team coordination' },
    ],
  },
  {
    title: 'PHC Worker Features',
    items: [
      { icon: UserRound, label: 'Doorstep maternal check-ins' },
      { icon: Smartphone, label: 'Low-bandwidth friendly workflows' },
      { icon: BellRing, label: 'Quick referral and response updates' },
    ],
  },
  {
    title: 'Security Features',
    items: [
      { icon: Lock, label: 'OTP secure login flow' },
      { icon: ShieldCheck, label: 'Access control for each role' },
      { icon: ClipboardCheck, label: 'Audit-ready activity records' },
    ],
  },
]

export const pricingPlans = [
  {
    name: 'Clinic Starter',
    price: '₹999/month',
    description: 'Ideal for small clinics starting maternal monitoring.',
    perks: ['Up to 150 active patients', 'Patient + doctor portals', 'Basic analytics reports'],
  },
  {
    name: 'Hospital Growth',
    price: '₹4,999/month',
    description: 'Built for growing hospitals managing higher maternal care volumes.',
    perks: ['Up to 1000 patients', 'Doctor workflows', 'Reports & alerts', 'Priority support'],
    featured: true,
  },
  {
    name: 'Enterprise Hospital',
    price: 'Custom Pricing',
    description: 'For large hospitals and multi-location healthcare systems.',
    perks: ['Unlimited scale', 'Enterprise integrations', 'Dedicated support'],
  },
]
