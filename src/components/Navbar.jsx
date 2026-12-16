import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { Link, NavLink } from 'react-router-dom'
import { navLinks } from '../data/siteData'
import AppLogo from './AppLogo'

const activeClass = 'text-slate-900'
const inactiveClass = 'text-slate-600 hover:text-slate-900'

function Navbar() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="sticky top-3 z-50 px-3 sm:px-6"
    >
      <nav className="container-base mt-3 rounded-2xl border border-white/70 bg-white/60 shadow-soft backdrop-blur-xl">
        <div className="flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <AppLogo size="sm" />
            <div>
              <p className="text-sm font-semibold leading-tight text-slate-900">MORA Care</p>
              <p className="text-xs text-slate-500">Maternal Health SaaS</p>
            </div>
          </Link>

          <div className="hidden items-center gap-7 md:flex">
            {navLinks.map((link) => (
              <NavLink
                key={link.path}
                to={link.path}
                className={({ isActive }) => `text-sm font-medium transition ${isActive ? activeClass : inactiveClass}`}
              >
                {link.label}
              </NavLink>
            ))}
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <Link to="/dashboard/patient" className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:scale-105">
              Patient Portal
            </Link>
            <Link to="/login" className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:scale-105">
              Login
            </Link>
            <Link
              to="/book-demo"
              className="rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2 text-sm font-semibold text-white transition hover:scale-105"
            >
              Book Demo
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex rounded-xl border border-border p-2 md:hidden"
            aria-label="Toggle menu"
          >
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {isOpen ? (
          <div className="space-y-2 border-t border-border px-1 py-3 md:hidden">
            {navLinks.map((link) => (
              <NavLink
                key={link.path}
                to={link.path}
                onClick={() => setIsOpen(false)}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-blue-50 text-slate-900' : 'text-slate-600'}`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <div className="grid grid-cols-2 gap-2 px-1 pt-2">
              <Link to="/dashboard/patient" onClick={() => setIsOpen(false)} className="rounded-xl border border-border bg-white px-3 py-2 text-center text-sm font-medium">
                Patient Portal
              </Link>
              <Link to="/login" onClick={() => setIsOpen(false)} className="rounded-xl border border-border bg-white px-3 py-2 text-center text-sm font-medium">
                Login
              </Link>
              <Link
                to="/book-demo"
                onClick={() => setIsOpen(false)}
                className="col-span-2 rounded-xl bg-gradient-to-r from-primary to-accent px-3 py-2 text-center text-sm font-semibold text-white"
              >
                Book Demo
              </Link>
            </div>
          </div>
        ) : null}
      </nav>
    </motion.header>
  )
}

export default Navbar
