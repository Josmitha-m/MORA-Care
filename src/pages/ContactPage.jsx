import { Clock3, MapPin, PhoneCall } from 'lucide-react'
import AnimatedSection from '../components/AnimatedSection'
import PageHeader from '../components/PageHeader'

function ContactPage() {
  return (
    <section className="section-padding">
      <div className="container-base">
        <PageHeader
          eyebrow="Contact Us"
          title="Speak With the MORA Care Team"
          description="Get implementation support, commercial details, and onboarding guidance."
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <AnimatedSection className="card-base space-y-5">
            <h2 className="text-2xl font-bold text-slate-900">Contact Information</h2>
            <p className="flex items-center gap-3 text-slate-600"><MapPin className="text-primary" size={18} /> 21 Health Park, Hyderabad, India</p>
            <p className="flex items-center gap-3 text-slate-600"><PhoneCall className="text-primary" size={18} /> +91 98765 43210</p>
            <p className="flex items-center gap-3 text-slate-600"><Clock3 className="text-primary" size={18} /> Mon to Sat, 9:00 AM to 7:00 PM</p>
          </AnimatedSection>

          <AnimatedSection className="card-base">
            <h2 className="text-2xl font-bold text-slate-900">Send a Message</h2>
            <form className="mt-6 space-y-4">
              <input className="w-full rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Name" />
              <input className="w-full rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Phone" />
              <input className="w-full rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Organization" />
              <textarea className="h-32 w-full rounded-xl border border-border px-4 py-3 outline-none focus:ring-2 focus:ring-blue-100" placeholder="Message" />
              <button type="button" className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:scale-105">
                Submit Inquiry
              </button>
            </form>
          </AnimatedSection>
        </div>
      </div>
    </section>
  )
}

export default ContactPage
