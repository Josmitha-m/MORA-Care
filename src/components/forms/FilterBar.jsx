function FilterBar({ searchPlaceholder, filters = [], chips = [] }) {
  return (
    <section className="card-base mb-4 p-4">
      <div className="grid gap-3 md:grid-cols-4">
        <input className="input-base md:col-span-2" placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
        {filters.map((filter) => (
          <select key={filter.label} className="input-base" aria-label={filter.label} defaultValue="">
            <option value="" disabled>
              {filter.label}
            </option>
            {filter.options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        ))}
      </div>
      {chips.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button key={chip} className="rounded-full border border-border bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              {chip}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}

export default FilterBar
