import { motion } from 'framer-motion'
import { Bell, HeartPulse, MoveRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import AnimatedSection from '../components/AnimatedSection'
import PageHeader from '../components/PageHeader'
import { howItWorks, keyFeatures, rolePortals, trustedBy } from '../data/siteData'

const stats = [
  { label: 'Heart Rate', value: '78 BPM', icon: HeartPulse },
  { label: 'Oxygen', value: '98%', icon: ShieldCheck },
  { label: 'BP', value: 'Safe', icon: Bell },
  { label: 'Baby Movement', value: 'Active', icon: MoveRight },
  { label: 'Alert Status', value: 'Normal', icon: ShieldCheck },
]

function HomePage() {
  return (
    <div>
      <section className="section-padding bg-hero">
        <div className="container-base grid items-center gap-10 lg:grid-cols-2">
          <AnimatedSection>
            <p className="inline-flex rounded-full bg-white/70 px-4 py-1 text-sm font-semibold text-slate-700 shadow">
              Maternal Healthcare SaaS Platform
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-text md:text-6xl">
              Smart Maternal Monitoring for Every Mother
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">
              Monitor pregnancy and postpartum health remotely with wearable technology, alerts, and doctor dashboards.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/dashboard/patient" className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:scale-105">
                Open Patient Portal
              </Link>
              <Link to="/book-demo" className="rounded-xl border border-border bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:scale-105">
                Book Demo
              </Link>
            </div>
          </AnimatedSection>

          <AnimatedSection className="glass-card p-6 md:p-8">
            <h3 className="text-lg font-semibold text-slate-900">Live Monitoring Dashboard</h3>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {stats.map((item) => (
                <motion.div key={item.label} whileHover={{ y: -2 }} className="rounded-xl border border-white/70 bg-white/60 p-4">
                  <div className="mb-2 inline-flex rounded-lg bg-blue-50 p-2 text-primary">
                    <item.icon size={16} />
                  </div>
                  <p className="text-xs text-slate-500">{item.label}</p>
                  <p className="text-lg font-bold text-slate-900">{item.value}</p>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      <AnimatedSection className="section-padding">
        <div className="container-base">
          <p className="text-center text-sm font-semibold uppercase tracking-wide text-slate-500">Trusted By</p>
          <div className="mt-6 grid gap-4 text-center sm:grid-cols-2 md:grid-cols-5">
            {trustedBy.map((name) => (
              <div key={name} className="rounded-xl border border-border bg-white p-4 text-sm font-semibold text-slate-600 shadow-sm">
                {name}
              </div>
            ))}
          </div>
        </div>
      </AnimatedSection>

      <AnimatedSection className="section-padding pt-0">
        <div className="container-base">
          <PageHeader title="How It Works" description="Simple workflows that connect mothers, caregivers, doctors, and healthcare systems." />
          <div className="grid gap-6 md:grid-cols-3">
            {howItWorks.map((step, index) => (
              <div key={step.title} className="card-base">
                <p className="mb-3 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">Step {index + 1}</p>
                <h3 className="text-lg font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </AnimatedSection>

      <AnimatedSection className="section-padding pt-0">
        <div className="container-base">
          <PageHeader title="Key Features" description="Everything required to run modern maternal monitoring at scale." />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {keyFeatures.map((feature) => (
              <div key={feature.title} className="card-base">
                <feature.icon className="text-primary" size={20} />
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{feature.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </AnimatedSection>

      <AnimatedSection className="section-padding pt-0">
        <div className="container-base">
          <PageHeader title="Role Based Portals" description="Dedicated experiences tailored for every stakeholder in maternal healthcare." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {rolePortals.map((portal) => (
              <div key={portal.title} className="card-base text-center">
                <portal.icon className="mx-auto text-primary" />
                <p className="mt-3 font-semibold text-slate-800">{portal.title}</p>
              </div>
            ))}
          </div>
        </div>
      </AnimatedSection>

    </div>
  )
}

export default HomePage
