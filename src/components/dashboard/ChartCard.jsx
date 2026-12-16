function ChartCard({ title, actions, children }) {
  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-soft">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

export default ChartCard
