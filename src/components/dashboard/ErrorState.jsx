import { AlertTriangle } from 'lucide-react'

function ErrorState({ title = 'Failed to load data', text = 'Please try again in a few seconds.' }) {
  return (
    <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-center">
      <AlertTriangle className="mx-auto mb-3 text-red-500" />
      <p className="text-base font-semibold text-red-700">{title}</p>
      <p className="mt-1 text-sm text-red-600">{text}</p>
      <button className="mt-4 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white">Retry</button>
    </div>
  )
}

export default ErrorState
