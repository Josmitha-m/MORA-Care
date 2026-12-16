import { Inbox } from 'lucide-react'

function EmptyState({ title = 'No items found', text = 'Try adjusting filters or search terms.', cta = 'Refresh' }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
      <Inbox className="mx-auto mb-3 text-slate-400" size={24} />
      <p className="text-base font-semibold text-slate-800">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{text}</p>
      <button className="mt-4 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">{cta}</button>
    </div>
  )
}

export default EmptyState
