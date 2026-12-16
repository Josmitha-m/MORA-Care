import { Facebook, Instagram, Linkedin, Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import AppLogo from './AppLogo'

function Footer() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="container-base grid gap-10 py-12 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <AppLogo size="sm" />
            <div>
              <p className="font-semibold text-slate-900">MORA Care</p>
              <p className="text-xs text-slate-500">Smart Maternal Platform</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            From Pregnancy to Recovery, Smart Care for Every Mother.
          </p>
        </div>

        <div>
          <p className="font-semibold text-slate-900">Quick Links</p>
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            <Link to="/" className="block hover:text-slate-900">Home</Link>
            <Link to="/features" className="block hover:text-slate-900">Features</Link>
            <Link to="/pricing" className="block hover:text-slate-900">Pricing</Link>
            <Link to="/about" className="block hover:text-slate-900">About</Link>
          </div>
        </div>

        <div>
          <p className="font-semibold text-slate-900">Contact</p>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <p className="flex items-center gap-2"><MapPin size={14} /> Neelambur, Coimbatore, India</p>
            <p className="flex items-center gap-2"><Phone size={14} /> +91 90437 10638</p>
            <p className="flex items-center gap-2"><Mail size={14} /> moracarework@gmail.com</p>
          </div>
        </div>

        <div>
          <p className="font-semibold text-slate-900">Social</p>
          <div className="mt-4 flex items-center gap-2">
            {[Facebook, Linkedin, Instagram].map((Icon, idx) => (
              <a
                key={idx}
                href="/"
                className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-slate-50 text-slate-600 transition hover:text-slate-900"
              >
                <Icon size={16} />
              </a>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-sm text-slate-500">
        Copyright {new Date().getFullYear()} MORA Care. All rights reserved.
      </div>
    </footer>
  )
}

export default Footer
