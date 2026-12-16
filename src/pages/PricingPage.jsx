import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { motion } from 'framer-motion'
import AnimatedSection from '../components/AnimatedSection'
import PageHeader from '../components/PageHeader'
import { pricingPlans } from '../data/siteData'

function PricingPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const contactEmail = 'moracarework@gmail.com'
  const visiblePlans = pricingPlans.filter((plan) => plan.name === 'Clinic Starter' || plan.name === 'Enterprise Hospital')

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contactEmail)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <section className="section-padding">
        <div className="container-base">
          <PageHeader
            eyebrow="Simple Pricing"
            title="Plans Designed for Every Care Network"
            description="Choose a plan that fits your clinic, hospital growth, or enterprise operations."
          />
          <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
            {visiblePlans.map((plan) => (
              <AnimatedSection key={plan.name} className="h-full">
                <motion.article
                  whileHover={{ y: -3 }}
                  className={`card-base h-full ${plan.featured ? 'border-primary ring-2 ring-blue-100' : ''}`}
                >
                  {plan.featured ? (
                    <p className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">Most Popular</p>
                  ) : null}
                  <h3 className="mt-3 text-xl font-semibold text-slate-900">{plan.name}</h3>
                  <p className="mt-2 text-3xl font-extrabold text-slate-900">{plan.price}</p>
                  <p className="mt-3 text-sm text-slate-600">{plan.description}</p>
                  <ul className="mt-6 space-y-3">
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2 text-sm text-slate-700">
                        <CheckCircle2 size={16} className="mt-0.5 text-success" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className={`mt-7 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:scale-105 ${
                      plan.featured ? 'bg-slate-900 text-white' : 'border border-border bg-white text-slate-800'
                    }`}
                  >
                    Choose Plan
                  </button>
                </motion.article>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {modalOpen ? (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className="w-full max-w-md rounded-3xl border border-white/50 bg-white/35 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur-2xl"
            role="dialog"
            aria-modal="true"
          >
            <h3 className="text-2xl font-semibold text-slate-900">Proceed Further</h3>
            <p className="mt-3 text-sm text-slate-700">Please mail us at:</p>
            <p className="mt-1 text-base font-semibold text-slate-900">{contactEmail}</p>
            <p className="mt-4 text-sm text-slate-600">We will contact you ASAP regarding setup and onboarding.</p>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-white/70 bg-white/65 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:opacity-95"
              >
                {copied ? 'Copied' : 'Copy Email'}
              </button>
            </div>
          </motion.div>
          <button
            type="button"
            aria-label="Close modal backdrop"
            onClick={() => setModalOpen(false)}
            className="absolute inset-0 -z-10"
          />
        </div>
      ) : null}
    </>
  )
}

export default PricingPage
