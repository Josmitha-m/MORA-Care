import { motion } from 'framer-motion'
import { X } from 'lucide-react'

function Drawer({ open, title, onClose, children }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[65] bg-slate-900/25">
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        className="ml-auto h-full w-full max-w-md border-l border-white/40 bg-white/80 p-5 backdrop-blur-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white" aria-label="Close drawer">
            <X size={16} />
          </button>
        </div>
        {children}
      </motion.aside>
      <button className="absolute inset-0 -z-10" onClick={onClose} aria-label="Close drawer backdrop" />
    </div>
  )
}

export default Drawer
