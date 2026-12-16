function DashboardHeading({ title, subtitle }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{title}</h1>
      {subtitle ? <p className="mt-1 text-sm text-slate-600">{subtitle}</p> : null}
    </div>
  )
}

export default DashboardHeading
