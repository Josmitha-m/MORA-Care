import AnimatedSection from '../components/AnimatedSection'
import PageHeader from '../components/PageHeader'
import { featureCategories } from '../data/siteData'

function FeaturesPage() {
  return (
    <section className="section-padding">
      <div className="container-base">
        <PageHeader
          eyebrow="Platform Features"
          title="Role-Specific Capabilities Across the Care Journey"
          description="Powerful feature sets for patients, doctors, hospitals, PHC teams, and administrators."
        />
        <div className="space-y-8">
          {featureCategories.map((group) => (
            <AnimatedSection key={group.title} className="card-base">
              <h2 className="text-2xl font-bold text-slate-900">{group.title}</h2>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {group.items.map((item) => (
                  <div key={item.label} className="rounded-xl border border-border bg-slate-50 p-4">
                    <item.icon className="text-primary" size={18} />
                    <p className="mt-3 text-sm font-medium text-slate-700">{item.label}</p>
                  </div>
                ))}
              </div>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  )
}

export default FeaturesPage
