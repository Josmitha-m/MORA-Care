import { AnimatePresence, motion } from 'framer-motion'
import { Bell, LogOut, Siren } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { notificationsService } from '../../services/notificationsService'
import { patientService } from '../../services/patientService'
import SearchBar from './SearchBar'
import ProfileDropdown from './ProfileDropdown'

function TopNavbar({ showSOS = false }) {
  const navigate = useNavigate()
  const { logout, user, setUser } = useAuth()
  const [open, setOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [isSendingSos, setIsSendingSos] = useState(false)
  const [autoSosEnabled, setAutoSosEnabled] = useState(() => localStorage.getItem('auto_sos_enabled') === 'true')
  const [filter, setFilter] = useState('all')
  const [items, setItems] = useState([])
  const unreadCount = useMemo(() => items.filter((item) => item.unread).length, [items])
  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((item) => item.type === filter)),
    [filter, items],
  )

  useEffect(() => {
    let mounted = true
    const refresh = () => {
      notificationsService
        .mine()
        .then((data) => {
          if (!mounted) return
          setItems(
            (data?.items || []).map((item) => ({
              id: item.id,
              type: item.type || 'system',
              title: item.title,
              time: item.created_at ? new Date(item.created_at).toLocaleString() : 'Now',
              unread: !item.is_read,
            })),
          )
        })
        .catch(() => {
          if (mounted) setItems([])
        })
    }
    refresh()
    const timer = window.setInterval(refresh, 10000)
    return () => {
      mounted = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const handler = (event) => {
      if (typeof event?.detail?.enabled === 'boolean') setAutoSosEnabled(event.detail.enabled)
    }
    window.addEventListener('moracare:auto-sos-changed', handler)
    return () => window.removeEventListener('moracare:auto-sos-changed', handler)
  }, [])

  const pushSosToast = (message) => {
    window.dispatchEvent(new CustomEvent('moracare:sos-toast', { detail: { message } }))
  }

  const handleManualSos = async () => {
    if (isSendingSos) return
    try {
      setIsSendingSos(true)
      const response = await patientService.triggerSosAlert({
        trigger_type: 'manual',
        message: 'Emergency triggered manually.',
      })
      pushSosToast(response?.sms_failed ? 'SOS sent. SMS delivery failed.' : 'Emergency SOS sent.')
    } catch {
      pushSosToast('Unable to send SOS right now.')
    } finally {
      setIsSendingSos(false)
    }
  }

  const handleAutoSosToggle = () => {
    const nextValue = !autoSosEnabled
    setAutoSosEnabled(nextValue)
    localStorage.setItem('auto_sos_enabled', String(nextValue))
    window.dispatchEvent(new CustomEvent('moracare:auto-sos-changed', { detail: { enabled: nextValue } }))
  }

  const handleLogout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      if (user?.is_guest) {
        setUser(null)
        navigate('/', { replace: true })
        return
      }
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <header className="sticky top-3 z-30">
      <div className="flex items-center gap-3 rounded-2xl border border-white/40 bg-white/30 px-3 py-2 shadow-soft backdrop-blur-xl md:px-4">
        <SearchBar />
        <div className="ml-auto flex items-center gap-2">
          {showSOS ? (
            <button
              type="button"
              onClick={handleManualSos}
              disabled={isSendingSos}
              className="inline-flex items-center gap-1 rounded-xl bg-red-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-70"
            >
              <Siren size={14} />
              {isSendingSos ? 'Sending...' : 'SOS'}
            </button>
          ) : null}
          {showSOS ? (
            <button
              type="button"
              onClick={handleAutoSosToggle}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                autoSosEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
              }`}
            >
              <span>{`Auto SOS: ${autoSosEnabled ? 'ON' : 'OFF'}`}</span>
              <span
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
                  autoSosEnabled ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                    autoSosEnabled ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          ) : null}
          <button
            onClick={() => setOpen((prev) => !prev)}
            className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/40 bg-white/40 backdrop-blur-xl"
            aria-label="Open notification center"
          >
            <Bell size={16} className="text-slate-700" />
            {unreadCount ? (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white/70 px-3 py-2 text-xs font-semibold text-rose-700 backdrop-blur-xl transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <LogOut size={14} />
            {isLoggingOut ? 'Logging out...' : 'Logout'}
          </button>
          <ProfileDropdown />
        </div>
      </div>
      <AnimatePresence>
        {open ? (
          <motion.section
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute right-0 top-full z-50 mt-2 w-full max-w-sm rounded-2xl border border-white/40 bg-white/30 p-4 shadow-soft backdrop-blur-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900">Notification Center</p>
              <button
                className="text-xs font-semibold text-primary"
                onClick={async () => {
                  setItems((prev) => prev.map((item) => ({ ...item, unread: false })))
                  try {
                    await notificationsService.markAllRead()
                  } catch {
                    // no-op
                  }
                }}
              >
                Mark all as read
              </button>
            </div>
            <div className="mb-3 flex gap-1.5">
              {['all', 'alerts', 'system', 'messages'].map((item) => (
                <button
                  key={item}
                  onClick={() => setFilter(item)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    filter === item ? 'bg-slate-900 text-white' : 'bg-white/70 text-slate-600'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="max-h-80 space-y-2 overflow-auto pr-1">
              {filtered.length === 0 ? <p className="text-sm text-slate-500">No notifications yet</p> : null}
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-white/40 bg-white/60 p-3"
                  onClick={async () => {
                    if (!item.unread) return
                    setItems((prev) => prev.map((curr) => (curr.id === item.id ? { ...curr, unread: false } : curr)))
                    try {
                      await notificationsService.markRead(item.id)
                    } catch {
                      // no-op
                    }
                  }}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-700">{item.title}</p>
                    {item.unread ? <span className="ml-2 h-2 w-2 rounded-full bg-primary" /> : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{item.time}</p>
                </article>
              ))}
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>
    </header>
  )
}

export default TopNavbar
