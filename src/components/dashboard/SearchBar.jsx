import { Search } from 'lucide-react'

function SearchBar({ placeholder = 'Search patients, alerts, devices...' }) {
  return (
    <label className="flex w-full items-center gap-2 rounded-xl border border-white/40 bg-white/40 px-3 py-2 backdrop-blur-xl md:max-w-sm">
      <Search size={16} className="text-slate-400" />
      <input
        className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
        placeholder={placeholder}
      />
    </label>
  )
}

export default SearchBar
