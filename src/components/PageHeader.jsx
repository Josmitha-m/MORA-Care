function PageHeader({ eyebrow, title, description }) {
  return (
    <div className="mx-auto mb-10 max-w-3xl text-center md:mb-14">
      {eyebrow ? (
        <p className="mb-3 inline-flex rounded-full bg-blue-50 px-4 py-1 text-sm font-semibold text-primary">{eyebrow}</p>
      ) : null}
      <h1 className="text-3xl font-extrabold tracking-tight text-text sm:text-4xl md:text-5xl">{title}</h1>
      {description ? <p className="mt-4 text-base text-slate-600 md:text-lg">{description}</p> : null}
    </div>
  )
}

export default PageHeader
