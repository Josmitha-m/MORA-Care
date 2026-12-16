import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { motion } from 'framer-motion'
import AnimatedSection from '../components/AnimatedSection'
import PageHeader from '../components/PageHeader'

function BookDemoPage() {
  const [submitted, setSubmitted] = useState(false)

  const onSubmit = (event) => {
    event.preventDefault()
    setSubmitted(true)
    window.setTimeout(() => setSubmitted(false), 2500)
  }

  return (
    <section className="section-padding">
      <div className="container-base">
        <PageHeader
          eyebrow="Book Demo"
          title="See MORA Care in Action"
          description="Schedule a guided platform walkthrough with our implementation team."
        />
        <AnimatedSection className="mx-auto max-w-3xl card-base">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
            <input required className="rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Full Name" />
            <input required className="rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Phone" />
            <input required className="rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100 md:col-span-2" placeholder="Hospital / Clinic" />
            <input required className="rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Role" />
            <input required className="rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Preferred Time" />
            <button type="submit" className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:scale-105 md:col-span-2">
              Book Demo Slot
            </button>
          </form>
        </AnimatedSection>
      </div>

      {submitted ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-white/70 bg-white/65 px-4 py-3 text-sm text-slate-800 shadow-soft backdrop-blur-xl"
        >
          <CheckCircle2 className="text-success" size={18} />
          Demo request submitted successfully.
        </motion.div>
      ) : null}
    </section>
  )
}

export default BookDemoPage
