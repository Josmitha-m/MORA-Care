function StatusBadge({ level = 'success', text }) {
  const styles = {
    success: 'bg-green-50 text-green-700 border-green-100',
    warning: 'bg-amber-50 text-amber-700 border-amber-100',
    danger: 'bg-red-50 text-red-700 border-red-100',
    info: 'bg-blue-50 text-blue-700 border-blue-100',
  }

  return <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[level]}`}>{text}</span>
}

export default StatusBadge
