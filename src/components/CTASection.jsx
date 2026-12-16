import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'

function CTASection({ title, description }) {
  return (
    <section className="section-padding">
      <div className="container-base">
        <motion.div
          whileHover={{ y: -2 }}
          className="rounded-3xl bg-gradient-to-r from-blue-500 to-pink-400 px-6 py-10 text-white shadow-glow md:px-10"
        >
          <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
          <p className="mt-3 max-w-2xl text-blue-50">{description}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/book-demo"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:scale-105"
            >
              Book Demo
            </Link>
            <Link
              to="/login"
              className="rounded-xl border border-white/50 bg-white/10 px-5 py-2.5 text-sm font-semibold backdrop-blur transition hover:scale-105"
            >
              Login Portal
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

export default CTASection
