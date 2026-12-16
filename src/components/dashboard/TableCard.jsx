function TableCard({ title, columns = [], rows = [] }) {
  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-soft">
      <h3 className="mb-4 text-base font-semibold text-slate-900">{title}</h3>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-slate-500">
              {columns.map((col) => (
                <th key={col} className="pb-3 pr-4 font-medium">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-slate-50 text-slate-700 last:border-0">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="py-3 pr-4">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default TableCard
