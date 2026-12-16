import { motion } from 'framer-motion'
import { X } from 'lucide-react'

function Modal({ open, title, onClose, children }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/30 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-card w-full max-w-lg p-5"
        role="dialog"
        aria-modal="true"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/60" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>
        {children}
      </motion.div>
      <button className="absolute inset-0 -z-10" onClick={onClose} aria-label="Close modal backdrop" />
    </div>
  )
}

export default Modal
