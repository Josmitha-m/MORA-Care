import { motion } from 'framer-motion'

function GlassStatCard({ title, value, note, icon: Icon, valueClassName = '', noteClassName = '', onClick, trailing }) {
  return (
    <motion.article
      whileHover={{ y: -2 }}
      onClick={onClick}
      className={`rounded-2xl border border-white/40 bg-white/30 p-4 shadow-soft backdrop-blur-xl md:p-5 ${
        onClick ? 'cursor-pointer transition hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-600">{title}</p>
          <p className={`mt-2 text-2xl font-bold text-slate-900 ${valueClassName}`}>{value}</p>
          {note ? <p className={`mt-1 text-xs text-slate-500 ${noteClassName}`}>{note}</p> : null}
        </div>
        <div className="flex shrink-0 items-start gap-2">
          {trailing}
          {Icon ? (
            <div className="rounded-xl bg-white/60 p-2 text-primary">
              <Icon size={18} />
            </div>
          ) : null}
        </div>
      </div>
    </motion.article>
  )
}

export default GlassStatCard
