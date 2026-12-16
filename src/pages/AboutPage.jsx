import AnimatedSection from '../components/AnimatedSection'
import PageHeader from '../components/PageHeader'

const infoCards = [
  {
    title: 'Company Mission',
    description: 'Enable proactive maternal and postpartum care through connected wearable monitoring and smart clinical workflows.',
  },
  {
    title: 'Why Maternal Healthcare Matters',
    description: 'Early risk detection and timely intervention can dramatically improve outcomes for mothers and newborns.',
  },
  {
    title: 'Rural Care Challenge',
    description: 'Rural communities often face delayed access to specialists, fragmented data, and inconsistent follow-up care.',
  },
  {
    title: 'How MORA Care Solves It',
    description: 'A unified care platform with role-based portals, alerting, and remote monitoring supports every stakeholder.',
  },
  {
    title: 'Future Vision',
    description: 'Build the most trusted maternal intelligence platform for equitable healthcare outcomes across all regions.',
  },
]

function AboutPage() {
  return (
    <section className="section-padding">
      <div className="container-base">
        <PageHeader
          eyebrow="About MORA Care"
          title="Building the Future of Maternal Healthcare"
          description="We combine clinical empathy and smart technology to support mothers from pregnancy to recovery."
        />
        <AnimatedSection className="grid gap-6 md:grid-cols-2">
          {infoCards.map((item) => (
            <article key={item.title} className="card-base">
              <h3 className="text-xl font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-3 text-sm text-slate-600">{item.description}</p>
            </article>
          ))}
        </AnimatedSection>
      </div>
    </section>
  )
}

export default AboutPage
