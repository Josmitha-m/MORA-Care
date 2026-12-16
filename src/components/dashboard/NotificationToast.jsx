import { motion } from 'framer-motion'
import { CircleCheck } from 'lucide-react'

function NotificationToast({ text = 'Vitals synced successfully.' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-white/40 bg-white/30 px-4 py-2.5 text-sm text-slate-700 shadow-soft backdrop-blur-xl"
    >
      <CircleCheck size={16} className="text-success" />
      {text}
    </motion.div>
  )
}

export default NotificationToast
