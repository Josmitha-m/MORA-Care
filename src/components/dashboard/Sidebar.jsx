import { Menu } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import AppLogo from '../AppLogo'

function Sidebar({ roleLabel, items }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed left-4 top-5 z-40 grid h-10 w-10 place-items-center rounded-xl border border-border bg-white shadow-soft lg:hidden"
      >
        <Menu size={18} />
      </button>
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 border-r border-slate-100 bg-white p-5 shadow-soft transition-transform duration-300 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mb-4 ml-auto block rounded-lg px-2 py-1 text-xs text-slate-500 lg:hidden"
        >
          Close
        </button>
        <div className="mb-8 flex items-center gap-2">
          <AppLogo size="md" />
          <div>
            <p className="text-sm font-semibold text-slate-900">MORA Care</p>
            <p className="text-xs text-slate-500">{roleLabel}</p>
          </div>
        </div>
        <nav className="space-y-1.5">
          {items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setOpen(false)}
              end={item.path.split('/').length === 3}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-blue-50 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                }`
              }
            >
              <item.icon size={16} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open ? <button className="fixed inset-0 z-30 bg-slate-900/20 lg:hidden" onClick={() => setOpen(false)} /> : null}
    </>
  )
}

export default Sidebar
