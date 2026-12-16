import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  CalendarClock,
  Droplets,
  Gauge,
  HeartPulse,
  Mic,
  ShieldCheck,
  Thermometer,
  Waves,
  Zap,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartCard from '../../../components/dashboard/ChartCard'
import DashboardHeading from '../../../components/dashboard/DashboardHeading'
import GlassStatCard from '../../../components/dashboard/GlassStatCard'
import LoadingSkeleton from '../../../components/dashboard/LoadingSkeleton'
import { useApi } from '../../../hooks/useApi'
import { useAuth } from '../../../context/AuthContext'
import { messagesService } from '../../../services/messagesService'
import { patientService } from '../../../services/patientService'
import { reportsService } from '../../../services/reportsService'
import { subscribeToPatientVitals } from '../../../services/firebaseLive'
import { formatApiError } from '../../../utils/formatApiError'
import { getLocal, saveLocal } from '../../../utils/offlineStorage'
import { jsPDF } from 'jspdf'
import { usePatientFirebaseLive } from '../../../hooks/usePatientFirebaseLive'
import { useLiveVitalsTrend } from '../../../hooks/useLiveVitalsTrend'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function monitoringSnapshotHasFields(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return false
  const keys = ['heartrate', 'heart_rate', 'spo2', 'gsr', 'motion', 'sound', 'accel', 'timestamp']
  return keys.some((k) => {
    const v = snapshot[k]
    return v != null && v !== ''
  })
}

function formatMonitoringAccelValue(accel) {
  if (accel == null) return '—'
  if (typeof accel === 'object') {
    try {
      return JSON.stringify(accel)
    } catch {
      return '—'
    }
  }
  return String(accel)
}

function formatMonitoringMotionValue(motion) {
  if (motion == null || motion === '') return '—'
  if (typeof motion === 'object') {
    try {
      return JSON.stringify(motion)
    } catch {
      return '—'
    }
  }
  return String(motion)
}

function formatNextAppointment(appointment) {
  if (!appointment?.scheduled_at) return 'No appointment'
  const when = new Date(appointment.scheduled_at)
  if (Number.isNaN(when.getTime())) return 'No appointment'

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfTarget = new Date(when.getFullYear(), when.getMonth(), when.getDate())
  const dayDiff = Math.round((startOfTarget - startOfToday) / 86400000)
  const timeText = when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  if (dayDiff === 0) return `Today ${timeText}`
  if (dayDiff === 1) return `Tomorrow ${timeText}`
  return when.toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function buildWeeklyTrend(series = []) {
  const byDay = new Map()
  series.forEach((row) => {
    const date = new Date(row.time)
    if (Number.isNaN(date.getTime())) return
    const dayLabel = date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)
    byDay.set(dayLabel, row)
  })
  return WEEKDAY_LABELS.map((day) => ({ day, ...(byDay.get(day) || {}) }))
}

export function PatientDashboardPage() {
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showPregnancyModal, setShowPregnancyModal] = useState(false)
  const [expectedDueDate, setExpectedDueDate] = useState('')
  const [lmpDate, setLmpDate] = useState('')
  const [pregnancyToast, setPregnancyToast] = useState('')
  const [sosToast, setSosToast] = useState('')
  const [savingPregnancy, setSavingPregnancy] = useState(false)
  const [autoSosEnabled, setAutoSosEnabled] = useState(() => localStorage.getItem('auto_sos_enabled') === 'true')
  const [autoSosVitals, setAutoSosVitals] = useState({
    temperature: null,
    gyro_x: null,
    gyro_y: null,
    gyro_z: null,
    heartrate: null,
    spo2: null,
    motion: null,
    sound: null,
  })
  const [emergencyTriggered, setEmergencyTriggered] = useState(false)
  const autoSosCooldownRef = useRef(0)
  const dashboardApi = useApi(patientService.getDashboardReal, [])
  const dashboard = dashboardApi.data
  const pregnancyApi = useApi(patientService.getPregnancyDetails, [])
  const monitoringLoading = dashboardApi.loading
  const trendApi = useApi(() => patientService.getMonitoringReal(7), [])
  const nextAppointmentApi = useApi(patientService.getNextAppointment, [])
  const nextAppointment = nextAppointmentApi.data?.appointment || null
  const fbLive = usePatientFirebaseLive()
  const liveTrend = useLiveVitalsTrend(fbLive.snapshot, {
    enabled: fbLive.configured && fbLive.status === 'live',
    maxPoints: 40,
  })

  useEffect(() => {
    if (dashboard?.needs_onboarding_popup) setShowOnboarding(true)
  }, [dashboard?.needs_onboarding_popup])

  useEffect(() => {
    const unsubscribe = subscribeToPatientVitals((nextVitals) => {
      setAutoSosVitals(nextVitals)
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    const syncAutoSos = (event) => {
      if (typeof event?.detail?.enabled === 'boolean') {
        setAutoSosEnabled(event.detail.enabled)
        return
      }
      setAutoSosEnabled(localStorage.getItem('auto_sos_enabled') === 'true')
    }
    window.addEventListener('moracare:auto-sos-changed', syncAutoSos)
    window.addEventListener('storage', syncAutoSos)
    return () => {
      window.removeEventListener('moracare:auto-sos-changed', syncAutoSos)
      window.removeEventListener('storage', syncAutoSos)
    }
  }, [])

  useEffect(() => {
    const showToast = (event) => {
      const message = event?.detail?.message
      if (!message) return
      setSosToast(message)
      window.setTimeout(() => setSosToast(''), 3500)
    }
    window.addEventListener('moracare:sos-toast', showToast)
    return () => window.removeEventListener('moracare:sos-toast', showToast)
  }, [])

  useEffect(() => {
    if (!autoSosEnabled) return
    const gyroX = Number(autoSosVitals?.gyro_x)
    const gyroY = Number(autoSosVitals?.gyro_y)
    const gyroZ = Number(autoSosVitals?.gyro_z)
    if (![gyroX, gyroY, gyroZ].every(Number.isFinite)) return
    if (!(gyroX < 0 && gyroY < 0 && gyroZ < 0)) return

    const now = Date.now()
    if (now - autoSosCooldownRef.current < 60000) return
    autoSosCooldownRef.current = now

    ;(async () => {
      try {
        await patientService.triggerSosAlert({
          trigger_type: 'auto_fall',
          message: 'Fall detected from gyroscope values. Emergency SOS triggered automatically.',
        })
        setSosToast('Fall detected! Emergency SOS sent.')
      } catch {
        setSosToast('Fall detected, but SOS sending failed.')
      } finally {
        setEmergencyTriggered(true)
        window.setTimeout(() => setEmergencyTriggered(false), 10000)
        window.setTimeout(() => setSosToast(''), 3500)
      }
    })()
  }, [autoSosEnabled, autoSosVitals])

  useEffect(() => {
    if (!pregnancyApi.data) return
    setExpectedDueDate(pregnancyApi.data.expected_due_date || '')
    setLmpDate(pregnancyApi.data.lmp_date || '')
  }, [pregnancyApi.data])

  useEffect(() => {
    const interval = window.setInterval(() => {
      nextAppointmentApi.execute().catch(() => {})
    }, 30000)
    return () => window.clearInterval(interval)
  }, [])

  const pregnancyWeekValue = dashboard?.pregnancy_week && dashboard.pregnancy_week > 0 ? dashboard.pregnancy_week : '--'
  const dueInDaysValue = dashboard?.due_in_days && dashboard.due_in_days > 0 ? `${dashboard.due_in_days} days` : '--'
  const todayStatusValue = dashboard?.today_status && dashboard.today_status !== 'Device Offline' ? dashboard.today_status : 'Offline'

  const todayStatusDisplay = useMemo(() => {
    if (emergencyTriggered) return 'Emergency Triggered'
    if (fbLive.configured) {
      if (fbLive.status === 'loading') return 'Loading...'
      if (fbLive.status === 'error') return 'Connection Error'
      return fbLive.online ? 'Online' : 'Offline'
    }
    return todayStatusValue
  }, [emergencyTriggered, fbLive.configured, fbLive.status, fbLive.online, todayStatusValue])

  const summary = useMemo(
    () => [
      {
        title: 'Pregnancy Week',
        value: pregnancyWeekValue,
        valueClassName: 'text-lg md:text-xl font-medium leading-snug',
        icon: CalendarClock,
        onClick: () => setShowPregnancyModal(true),
      },
      {
        title: 'Due in',
        value: dueInDaysValue,
        valueClassName: 'text-lg md:text-xl font-medium leading-snug',
        icon: CalendarClock,
        onClick: () => setShowPregnancyModal(true),
      },
      {
        title: 'Today Status',
        value: todayStatusDisplay,
        note: fbLive.configured ? 'Live from Firebase sensor' : 'Live status from sensor data',
        valueClassName: `text-lg md:text-xl font-medium leading-snug ${emergencyTriggered ? 'text-rose-600' : ''}`,
        noteClassName: 'text-xs text-slate-500',
        icon: ShieldCheck,
      },
      {
        title: 'Next Appointment',
        value: formatNextAppointment(nextAppointment),
        note: nextAppointment?.doctorName ? `Dr. ${nextAppointment.doctorName}` : 'No appointment',
        valueClassName: 'text-lg md:text-xl font-semibold leading-tight',
        noteClassName: 'text-sm text-slate-500',
        icon: CalendarClock,
      },
    ],
    [pregnancyWeekValue, dueInDaysValue, todayStatusDisplay, nextAppointment, fbLive.configured, emergencyTriggered],
  )

  const belt = dashboard?.belt || { connected: false }

  const vitalsConnectedClass = 'text-lg md:text-xl font-medium leading-snug'
  const vitalsDisconnectedClass =
    'text-sm md:text-base font-medium leading-snug min-h-[2.75rem] flex items-center [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-hidden'

  const vitals = useMemo(() => {
    if (!fbLive.configured) {
      return [
        {
          title: 'Heart Rate',
          value:
            belt.connected && dashboard?.latest_vitals?.heart_rate != null
              ? `${dashboard.latest_vitals.heart_rate} BPM`
              : 'No live data',
          valueClassName: belt.connected ? vitalsConnectedClass : vitalsDisconnectedClass,
          icon: HeartPulse,
        },
        {
          title: 'SpO2',
          value: belt.connected && dashboard?.latest_vitals?.spo2 != null ? `${dashboard.latest_vitals.spo2}%` : 'No live data',
          valueClassName: belt.connected ? vitalsConnectedClass : vitalsDisconnectedClass,
          icon: Activity,
        },
        {
          title: 'Temperature',
          value:
            belt.connected && dashboard?.latest_vitals?.temperature != null
              ? `${dashboard.latest_vitals.temperature} C`
              : 'No live data',
          valueClassName: belt.connected ? vitalsConnectedClass : vitalsDisconnectedClass,
          icon: Thermometer,
        },
        {
          title: 'BP',
          value: belt.connected ? dashboard?.latest_vitals?.bp || 'No data' : 'No live data',
          valueClassName: belt.connected ? vitalsConnectedClass : vitalsDisconnectedClass,
          icon: ShieldCheck,
        },
        {
          title: 'Baby Movement',
          value: belt.connected ? 'Tracked' : 'No live data',
          valueClassName: belt.connected ? vitalsConnectedClass : vitalsDisconnectedClass,
          icon: Waves,
        },
      ]
    }
    if (fbLive.status === 'loading') {
      const loadingCard = (title, icon) => ({
        title,
        value: 'Loading...',
        valueClassName: vitalsDisconnectedClass,
        icon,
      })
      return [
        loadingCard('Heart Rate', HeartPulse),
        loadingCard('SpO2', Activity),
        loadingCard('Temperature', Thermometer),
        loadingCard('GSR', Zap),
        loadingCard('Baby Movement', Waves),
        loadingCard('Sound', Mic),
      ]
    }
    if (fbLive.status === 'error') {
      const errCard = (title, icon) => ({
        title,
        value: 'Connection Error',
        valueClassName: vitalsDisconnectedClass,
        icon,
      })
      return [
        errCard('Heart Rate', HeartPulse),
        errCard('SpO2', Activity),
        errCard('Temperature', Thermometer),
        errCard('GSR', Zap),
        errCard('Baby Movement', Waves),
        errCard('Sound', Mic),
      ]
    }
    const s = fbLive.snapshot || {}
    const live = liveTrend.display || {}
    const hr = Number(live.heart_rate ?? s.heartrate ?? s.heart_rate)
    const spo2 = Number(live.spo2 ?? s.spo2)
    const firebaseTemp = Number(live.temperature ?? autoSosVitals?.temperature)
    const gsr = live.gsr ?? s.gsr
    const motion = live.motion ?? s.motion
    const sound = live.sound ?? s.sound
    const hasRecent = fbLive.online || Boolean(liveTrend.display)
    const fmt = (v) => (v === null || v === undefined || v === '' ? 'No live data' : String(v))
    return [
      {
        title: 'Heart Rate',
        value: Number.isFinite(hr) ? `${hr} bpm` : 'No live data',
        valueClassName: Number.isFinite(hr) && hasRecent ? vitalsConnectedClass : vitalsDisconnectedClass,
        icon: HeartPulse,
      },
      {
        title: 'SpO2',
        value: Number.isFinite(spo2) ? `${spo2}%` : 'No live data',
        valueClassName: Number.isFinite(spo2) && hasRecent ? vitalsConnectedClass : vitalsDisconnectedClass,
        icon: Activity,
      },
      {
        title: 'Temperature',
        value: Number.isFinite(firebaseTemp) ? `${firebaseTemp.toFixed(1)} \u00B0C` : '-- \u00B0C',
        valueClassName: Number.isFinite(firebaseTemp) && hasRecent ? vitalsConnectedClass : vitalsDisconnectedClass,
        icon: Thermometer,
      },
      {
        title: 'GSR',
        value: fmt(gsr),
        valueClassName: gsr !== null && gsr !== undefined && gsr !== '' && hasRecent ? vitalsConnectedClass : vitalsDisconnectedClass,
        icon: Zap,
      },
      {
        title: 'Baby Movement',
        value: fmt(motion),
        valueClassName: motion !== null && motion !== undefined && motion !== '' && hasRecent ? vitalsConnectedClass : vitalsDisconnectedClass,
        icon: Waves,
      },
      {
        title: 'Sound',
        value: fmt(sound),
        valueClassName: sound !== null && sound !== undefined && sound !== '' && hasRecent ? vitalsConnectedClass : vitalsDisconnectedClass,
        icon: Mic,
      },
    ]
  }, [
    autoSosVitals?.temperature,
    liveTrend.display,
    fbLive.configured,
    fbLive.status,
    fbLive.online,
    fbLive.snapshot,
    belt.connected,
    dashboard,
    vitalsConnectedClass,
    vitalsDisconnectedClass,
  ])

  const rawTrendRows = trendApi.data?.series || []
  const trendRows = buildWeeklyTrend(rawTrendRows)
  const hasBackendTrendData = rawTrendRows.length > 0
  const hasLiveHrChart = liveTrend.series.length > 0
  const chartData = hasLiveHrChart ? liveTrend.series : trendRows
  const chartMode = hasLiveHrChart ? 'firebase' : hasBackendTrendData ? 'backend' : 'none'
  const vitalsGridClass =
    fbLive.configured && fbLive.status !== 'idle'
      ? 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'
      : 'grid gap-4 md:grid-cols-2 xl:grid-cols-5'

  const calculatePreview = () => {
    const due = expectedDueDate ? new Date(expectedDueDate) : null
    if (!due || Number.isNaN(due.getTime())) return { week: '--', dueIn: '--' }
    const now = new Date()
    const totalDays = 280
    const remainingDays = Math.max(Math.ceil((due.getTime() - now.getTime()) / 86400000), 0)
    const elapsedDays = totalDays - remainingDays
    const week = Math.max(0, Math.floor(elapsedDays / 7))
    const dueIn = remainingDays > 0 ? `${remainingDays} days (${Math.ceil(remainingDays / 7)} weeks)` : 'Due date reached'
    return { week: week > 0 ? week : '--', dueIn }
  }

  const savePregnancyDetails = async () => {
    if (!expectedDueDate) {
      setPregnancyToast('Expected due date is required')
      return
    }
    try {
      setSavingPregnancy(true)
      await patientService.updatePregnancyDetails({
        expected_due_date: expectedDueDate,
        lmp_date: lmpDate || null,
      })
      await Promise.all([dashboardApi.execute(), pregnancyApi.execute()])
      setShowPregnancyModal(false)
      setPregnancyToast('Pregnancy details updated successfully')
    } catch (error) {
      setPregnancyToast(formatApiError(error, 'Unable to update pregnancy details'))
    } finally {
      setSavingPregnancy(false)
    }
  }

  return (
    <div className="space-y-5">
      <DashboardHeading title="Patient Dashboard" subtitle="Smart maternal monitoring for safe pregnancy and recovery." />
      {pregnancyToast ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700">{pregnancyToast}</div>
      ) : null}
      {sosToast ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700">{sosToast}</div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summary.map((item) => (
          <GlassStatCard key={item.title} {...item} />
        ))}
      </div>
      <div className={vitalsGridClass}>
        {vitals.map((item) => (
          <GlassStatCard key={item.title} {...item} />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Hydration Goal', value: liveTrend.display?.hydration ?? dashboard?.hydration?.percent ?? 0 },
          { label: 'Medication Adherence', value: liveTrend.display?.medication ?? dashboard?.medication_adherence?.percent ?? 0 },
          { label: 'Daily Activity', value: liveTrend.display?.activity ?? dashboard?.activity?.percent ?? 0 },
        ].map((tracker) => (
          <div key={tracker.label} className="card-base flex items-center gap-4 p-4">
            <div
              className="grid h-16 w-16 place-items-center rounded-full text-xs font-bold text-slate-700"
              style={{ background: `conic-gradient(#60A5FA ${tracker.value * 3.6}deg, #e2e8f0 0deg)` }}
            >
              <span className="grid h-12 w-12 place-items-center rounded-full bg-white">{tracker.value}%</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">{tracker.label}</p>
              <p className="text-xs text-slate-500">Live from backend data</p>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-4">
        <ChartCard title="Health Trend Chart">
          <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-slate-100 bg-gradient-to-b from-slate-50/60 to-white p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" minTickGap={28} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" domain={[50, 160]} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 700]} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0' }}
                  labelStyle={{ fontWeight: 600, color: '#0f172a' }}
                />
                <Legend />
                {chartMode === 'firebase' ? (
                  <>
                    <Line yAxisId="left" dataKey="heart_rate" name="Heart Rate" stroke="#60A5FA" strokeWidth={2.5} dot={false} type="monotone" />
                    <Line yAxisId="left" dataKey="spo2" name="SpO2" stroke="#F472B6" strokeWidth={2.5} dot={false} type="monotone" />
                    <Line yAxisId="right" dataKey="gsr" name="GSR" stroke="#8b5cf6" strokeWidth={2.5} dot={false} type="monotone" />
                  </>
                ) : null}
                {chartMode === 'backend' ? (
                  <>
                    <Line yAxisId="left" dataKey="heart_rate" name="Heart Rate" stroke="#60A5FA" strokeWidth={2.5} dot={false} type="monotone" />
                    <Line yAxisId="left" dataKey="spo2" name="SpO2" stroke="#F472B6" strokeWidth={2.5} dot={false} type="monotone" />
                    <Line yAxisId="left" dataKey="temperature" name="Temperature" stroke="#10b981" strokeWidth={2.5} dot={false} type="monotone" />
                  </>
                ) : null}
              </LineChart>
            </ResponsiveContainer>
            {!trendApi.loading && chartMode === 'none' ? (
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm font-medium text-slate-500">
                No health data available
              </div>
            ) : null}
          </div>
        </ChartCard>
      </div>
      {monitoringLoading ? <LoadingSkeleton /> : null}
      {showPregnancyModal ? (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/50 bg-white/90 p-6 shadow-2xl shadow-slate-900/20">
            <p className="text-lg font-semibold text-slate-900">Update Pregnancy Details</p>
            <p className="mt-1 text-sm text-slate-600">Set due date to auto-calculate pregnancy week and due-in progress.</p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Expected Due Date</label>
                <input
                  type="date"
                  value={expectedDueDate}
                  onChange={(e) => setExpectedDueDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Last Menstrual Period (optional)</label>
                <input
                  type="date"
                  value={lmpDate}
                  onChange={(e) => setLmpDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                <p>
                  <span className="font-semibold">Pregnancy Week:</span> {calculatePreview().week}
                </p>
                <p className="mt-1">
                  <span className="font-semibold">Due In:</span> {calculatePreview().dueIn}
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPregnancyModal(false)}
                className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={savePregnancyDetails}
                disabled={savingPregnancy}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {savingPregnancy ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
          <button type="button" onClick={() => setShowPregnancyModal(false)} className="absolute inset-0 -z-10" />
        </div>
      ) : null}
      {showOnboarding ? (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/50 bg-white/35 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur-2xl">
            <h3 className="text-lg font-semibold text-slate-900">Complete pregnancy details</h3>
            <input
              type="date"
              value={expectedDueDate}
              onChange={(e) => setExpectedDueDate(e.target.value)}
              className="mt-3 w-full rounded-xl border border-white/90 bg-white/90 px-4 py-3 text-sm outline-none"
            />
            <input
              type="date"
              value={lmpDate}
              onChange={(e) => setLmpDate(e.target.value)}
              placeholder="Last menstrual period (optional)"
              className="mt-3 w-full rounded-xl border border-white/90 bg-white/90 px-4 py-3 text-sm outline-none"
            />
            <div className="mt-4 flex justify-end">
              <button
                onClick={async () => {
                  if (!expectedDueDate) {
                    setPregnancyToast('Expected due date is required')
                    return
                  }
                  await patientService.updatePregnancyDetails({
                    expected_due_date: expectedDueDate,
                    lmp_date: lmpDate || null,
                  })
                  setShowOnboarding(false)
                  await Promise.all([dashboardApi.execute(), pregnancyApi.execute()])
                  setPregnancyToast('Pregnancy details updated successfully')
                }}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function PatientMonitoringPage() {
  const [days, setDays] = useState(7)
  const fbLive = usePatientFirebaseLive()
  const liveTrend = useLiveVitalsTrend(fbLive.snapshot, {
    enabled: fbLive.status === 'live',
    maxPoints: days === 7 ? 40 : 80,
  })

  const snapshot = fbLive.snapshot
  const live = liveTrend.display

  const vitalsCards = useMemo(() => {
    if (!snapshot && !live) {
      return [
        { title: 'Heart Rate', value: '—', icon: HeartPulse },
        { title: 'SpO2', value: '—', icon: Activity },
        { title: 'GSR', value: '—', icon: Zap },
        { title: 'Motion', value: '—', icon: Waves },
        { title: 'Sound', value: '—', icon: Mic },
        { title: 'Accelerometer', value: '—', icon: Gauge },
        { title: 'Timestamp', value: '—', icon: CalendarClock },
      ]
    }
    const source = snapshot || {}
    const hrN = Number(live?.heart_rate ?? source.heartrate ?? source.heart_rate)
    const spo2N = Number(live?.spo2 ?? source.spo2)
    const gsr = live?.gsr ?? source.gsr
    return [
      {
        title: 'Heart Rate',
        value: Number.isFinite(hrN) ? `${hrN} bpm` : '—',
        icon: HeartPulse,
      },
      {
        title: 'SpO2',
        value: Number.isFinite(spo2N) ? `${spo2N}%` : '—',
        icon: Activity,
      },
      {
        title: 'GSR',
        value: gsr != null && gsr !== '' ? String(gsr) : '—',
        icon: Zap,
      },
      {
        title: 'Motion',
        value: formatMonitoringMotionValue(live?.motion ?? source.motion),
        icon: Waves,
      },
      {
        title: 'Sound',
        value: (live?.sound ?? source.sound) != null && (live?.sound ?? source.sound) !== '' ? String(live?.sound ?? source.sound) : '—',
        icon: Mic,
      },
      {
        title: 'Accelerometer',
        value: formatMonitoringAccelValue(live?.accel ?? source.accel),
        icon: Gauge,
      },
      {
        title: 'Timestamp',
        value: new Date().toLocaleString(),
        icon: CalendarClock,
      },
    ]
  }, [snapshot, live])

  const chartRows = liveTrend.series
  const showFirebaseLoading = fbLive.configured && fbLive.status === 'loading'
  const showWaiting =
    !fbLive.configured ||
    fbLive.status === 'idle' ||
    (fbLive.status === 'live' && !monitoringSnapshotHasFields(snapshot) && chartRows.length === 0)
  const showChart = chartRows.length > 0 && fbLive.status !== 'error'

  return (
    <div className="space-y-4">
      <DashboardHeading title="Monitoring" subtitle="Live vitals and trend analytics." />
      {showFirebaseLoading ? <LoadingSkeleton /> : null}
      <div className="flex gap-2">
        <button onClick={() => setDays(7)} className={`rounded-xl px-3 py-1.5 text-xs ${days === 7 ? 'bg-slate-900 text-white' : 'bg-white border border-border'}`}>7 days</button>
        <button onClick={() => setDays(30)} className={`rounded-xl px-3 py-1.5 text-xs ${days === 30 ? 'bg-slate-900 text-white' : 'bg-white border border-border'}`}>30 days</button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {vitalsCards.map((item) => (
          <GlassStatCard key={item.title} title={item.title} value={item.value} icon={item.icon} />
        ))}
      </div>
      <ChartCard title="Maternal Vitals Trends">
        <div className="relative h-80">
          {showChart ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" minTickGap={28} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" domain={[50, 160]} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 700]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line yAxisId="left" dataKey="heart_rate" name="Heart Rate" stroke="#60A5FA" strokeWidth={2} dot={false} type="monotone" connectNulls />
                <Line yAxisId="left" dataKey="spo2" name="SpO2" stroke="#F9A8D4" strokeWidth={2} dot={false} type="monotone" connectNulls />
                <Line yAxisId="right" dataKey="gsr" name="GSR" stroke="#8b5cf6" strokeWidth={2} dot={false} type="monotone" connectNulls />
              </LineChart>
            </ResponsiveContainer>
          ) : null}
          {fbLive.configured && fbLive.status === 'error' ? (
            <div className="grid h-full place-items-center text-sm font-medium text-slate-500">Connection Error</div>
          ) : null}
          {!showFirebaseLoading && showWaiting && fbLive.status !== 'error' ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm font-medium text-slate-500">
              Waiting for sensor data...
            </div>
          ) : null}
        </div>
      </ChartCard>
    </div>
  )
}

export function PatientAlertsPage() {
  const alertsApi = useApi(patientService.getAlertsHistory, [])
  const contactApi = useApi(patientService.getEmergencyContact, [])
  const [contact, setContact] = useState({ name: '', phone_number: '' })
  const [savingContact, setSavingContact] = useState(false)
  const [sosLoading, setSosLoading] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    const item = contactApi.data?.item
    if (item) {
      setContact({
        name: item.name || '',
        phone_number: item.phone_number || '',
      })
    }
  }, [contactApi.data])

  const saveContact = async () => {
    try {
      setSavingContact(true)
      await patientService.saveEmergencyContactAlerts(contact)
      setToast('Emergency contact saved')
    } catch (error) {
      setToast('Server unavailable')
    } finally {
      setSavingContact(false)
    }
  }

  const triggerSos = async () => {
    if (!contact.phone_number?.trim()) {
      setToast('Please save emergency contact first')
      return
    }
    try {
      setSosLoading(true)
      const response = await patientService.triggerSosAlert({ trigger_type: 'manual', message: 'Emergency triggered manually.' })
      setToast(response?.sms_failed ? 'SMS failed, alert logged' : 'SOS alert sent successfully')
      await alertsApi.execute()
    } catch {
      setToast('Server unavailable')
    } finally {
      setSosLoading(false)
    }
  }

  const clearHistory = async () => {
    try {
      setClearing(true)
      await patientService.clearAlertsHistory()
      await alertsApi.execute()
      setToast('Alert history cleared')
    } catch {
      setToast('Server unavailable')
    } finally {
      setClearing(false)
    }
  }

  const items = alertsApi.data?.items || []
  return (
    <div className="space-y-4">
      <DashboardHeading title="Alerts" subtitle="Emergency contact, alert history, and SOS actions." />
      {(alertsApi.loading || contactApi.loading) ? <LoadingSkeleton /> : null}
      {toast ? <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700">{toast}</div> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-white/40 bg-white/35 p-5 shadow-soft backdrop-blur-xl">
          <p className="text-sm font-semibold text-slate-900">Emergency Contact</p>
          <div className="mt-3 space-y-2">
            <input
              value={contact.name}
              onChange={(e) => setContact((p) => ({ ...p, name: e.target.value }))}
              placeholder="Name"
              className="w-full rounded-xl border border-border px-3 py-2 text-sm"
            />
            <input
              value={contact.phone_number}
              onChange={(e) => setContact((p) => ({ ...p, phone_number: e.target.value }))}
              placeholder="Phone"
              className="w-full rounded-xl border border-border px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={saveContact}
              disabled={savingContact}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingContact ? 'Saving...' : 'Save'}
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-white/40 bg-white/35 p-5 shadow-soft backdrop-blur-xl lg:col-span-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Alert History</p>
            <button
              type="button"
              onClick={clearHistory}
              disabled={clearing}
              className="rounded-lg border border-border bg-white px-3 py-1 text-xs font-semibold text-slate-700 disabled:opacity-60"
            >
              {clearing ? 'Clearing...' : 'Clear'}
            </button>
          </div>
          <div className="mt-3 h-[520px] space-y-2 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-white/70 px-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-slate-800">{item.message}</p>
                  <p className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</p>
                </div>
                <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">{item.level}</span>
              </div>
            ))}
            {items.length === 0 ? <p className="text-sm text-slate-500">No alerts yet.</p> : null}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-6 shadow-soft">
        <p className="text-sm font-semibold text-rose-700">SOS Emergency</p>
        <button
          type="button"
          onClick={triggerSos}
          disabled={sosLoading}
          className="mt-3 w-full rounded-2xl bg-rose-600 px-4 py-3 text-base font-semibold text-white shadow hover:bg-rose-700 disabled:opacity-60"
        >
          {sosLoading ? 'Triggering SOS...' : 'Trigger SOS'}
        </button>
      </section>
    </div>
  )
}

export function PatientReportsPage() {
  const { data, loading } = useApi(patientService.getCompleteHealthReport, [])
  const [generating, setGenerating] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [reportId, setReportId] = useState('')
  const [toast, setToast] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [previewSummary, setPreviewSummary] = useState(null)
  const [offlineMode, setOfflineMode] = useState(!navigator.onLine)

  useEffect(() => {
    const networkHandler = (event) => {
      if (typeof event?.detail?.offline === 'boolean') setOfflineMode(event.detail.offline)
    }
    window.addEventListener('moracare:network', networkHandler)
    return () => window.removeEventListener('moracare:network', networkHandler)
  }, [])

  useEffect(() => {
    if (data?.report_id) setReportId(data.report_id)
  }, [data?.report_id])

  const handleGenerate = async () => {
    try {
      setGenerating(true)
      let generated
      if (!offlineMode) {
        generated = await reportsService.generatePatientReport()
      } else {
        const localSummary = {
          patient_name: data?.summary?.patient_name || 'Patient',
          pregnancy_week: data?.summary?.pregnancy_week || '--',
          due_in_days: data?.summary?.due_in_days || '--',
          appointments: data?.summary?.appointments || 'No appointment',
          vitals_summary: data?.summary?.vitals_summary || {},
          medication_adherence: data?.summary?.medication_adherence || {},
          activity: data?.summary?.activity || {},
          emergency_contact: getLocal('moracare_alert_contact', null),
          reminders: getLocal('moracare_reminders', []),
        }
        generated = { report_id: `offline-${Date.now()}`, summary: localSummary }
      }
      setReportId(generated.report_id)
      setPreviewSummary(generated.summary || null)
      setToast('Report generated successfully')
      setShowPreview(true)
    } catch (error) {
      const localSummary = {
        patient_name: data?.summary?.patient_name || 'Patient',
        pregnancy_week: data?.summary?.pregnancy_week || '--',
        due_in_days: data?.summary?.due_in_days || '--',
        appointments: data?.summary?.appointments || 'No appointment',
        vitals_summary: data?.summary?.vitals_summary || {},
        medication_adherence: data?.summary?.medication_adherence || {},
        activity: data?.summary?.activity || {},
        emergency_contact: getLocal('moracare_alert_contact', null),
        reminders: getLocal('moracare_reminders', []),
      }
      setPreviewSummary(localSummary)
      setShowPreview(true)
      setOfflineMode(true)
      setToast(formatApiError(error, 'Unable to generate report'))
    } finally {
      setGenerating(false)
    }
  }

  const handleDownload = async () => {
    if (!reportId) {
      setToast('Generate report first')
      return
    }
    try {
      setDownloading(true)
      if (!offlineMode && !String(reportId).startsWith('offline-')) {
        await reportsService.downloadGeneratedPatientReport(reportId)
      } else {
        const doc = new jsPDF()
        const lines = [
          'MORA Care - Complete Health Report',
          '',
          `Patient Name: ${previewSummary?.patient_name || 'Patient'}`,
          `Pregnancy Week: ${previewSummary?.pregnancy_week ?? '--'}`,
          `Due Date/Days: ${previewSummary?.due_in_days ?? '--'}`,
          `Status: ${previewSummary?.today_status || 'Offline'}`,
          `Upcoming Appointment: ${previewSummary?.appointments || 'No appointment'}`,
          `Medication: ${JSON.stringify(previewSummary?.medication_adherence || {})}`,
          `Emergency Contact: ${JSON.stringify(previewSummary?.emergency_contact || {})}`,
          `Activity: ${JSON.stringify(previewSummary?.activity || {})}`,
          `Vitals: ${JSON.stringify(previewSummary?.vitals_summary || {})}`,
        ]
        doc.setFontSize(11)
        doc.text(lines, 14, 18)
        doc.save('complete_health_report.pdf')
      }
      setToast('Report downloaded')
    } catch (error) {
      setToast(formatApiError(error, 'Unable to download report'))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-4">
      <DashboardHeading title="Reports" subtitle="Complete health report for maternal monitoring." />
      {offlineMode ? <p className="text-xs text-slate-500">Offline mode</p> : null}
      {loading ? <LoadingSkeleton /> : null}
      {toast ? <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700">{toast}</div> : null}
      <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
        <p className="font-semibold text-slate-900">Complete Health Report</p>
        <p className="mt-1 text-sm text-slate-600">
          Includes patient details, pregnancy progress, device status, vitals summary, alerts, reminders, activity, appointments, doctor notes, and diet suggestions.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-60"
          >
            {generating ? 'Generating...' : 'Generate PDF'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {downloading ? 'Downloading...' : 'Download PDF'}
          </button>
        </div>
      </div>
      {showPreview ? (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-white/50 bg-white/90 p-6 shadow-2xl shadow-slate-900/20">
            <p className="text-base font-semibold text-slate-900">Report Preview</p>
            <div className="mt-3 max-h-[60vh] overflow-auto rounded-xl border border-slate-100 p-3 text-sm text-slate-700">
              <p><span className="font-semibold">Patient:</span> {previewSummary?.patient_name || 'N/A'}</p>
              <p><span className="font-semibold">Pregnancy Week:</span> {previewSummary?.pregnancy_week ?? '--'}</p>
              <p><span className="font-semibold">Due In:</span> {previewSummary?.due_in_days ?? '--'} days</p>
              <p><span className="font-semibold">Next Appointment:</span> {previewSummary?.appointments || 'No appointment'}</p>
              <p><span className="font-semibold">Vitals:</span> {JSON.stringify(previewSummary?.vitals_summary || {})}</p>
              <p><span className="font-semibold">Medication:</span> {JSON.stringify(previewSummary?.medication_adherence || {})}</p>
              <p><span className="font-semibold">Activity:</span> {JSON.stringify(previewSummary?.activity || {})}</p>
              <p><span className="font-semibold">Diet Suggestions:</span> {(previewSummary?.diet_suggestions || []).length}</p>
              <p><span className="font-semibold">Doctor Notes:</span> {(previewSummary?.doctor_notes || []).length}</p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowPreview(false)} className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-medium text-slate-700">
                Close
              </button>
              <button type="button" onClick={handleDownload} disabled={downloading} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {downloading ? 'Downloading...' : 'Download PDF'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

const SAMPLE_REMINDERS = [
  { id: 'sample-folic', medicine_name: 'Folic Acid', dosage: '5 mg', time_of_day: '08:00', repeat_daily: true, is_completed: false },
  { id: 'sample-iron', medicine_name: 'Iron + Vitamin C', dosage: '1 tablet after food', time_of_day: '13:30', repeat_daily: true, is_completed: false },
  { id: 'sample-calcium', medicine_name: 'Calcium', dosage: '500 mg', time_of_day: '21:00', repeat_daily: true, is_completed: true },
]

const SAMPLE_DIETS = [
  {
    id: 'sample-diet-1',
    diet_text: 'Increase iron and protein for healthy pregnancy weight gain.',
    meal_plan: 'Breakfast: ragi porridge + banana. Lunch: rice, dal, palak. Snack: curd + nuts. Dinner: chapati + mixed vegetables.',
    restrictions: 'Avoid leftover refrigerated food, unpasteurized milk, and excess caffeine.',
  },
  {
    id: 'sample-diet-2',
    diet_text: 'Stay hydrated and include calcium-rich foods every day.',
    meal_plan: 'Drink 8–10 glasses of water. Include curd, sesame, ragi, and a glass of milk if tolerated.',
    restrictions: 'Limit fried snacks and packaged juices.',
  },
]

function isLocalReminderId(id) {
  const value = String(id || '')
  return value.startsWith('offline-') || value.startsWith('sample-')
}

export function PatientReminderPage() {
  const remindersApi = useApi(patientService.getRemindersV2, [])
  const [form, setForm] = useState({ medicine_name: '', dosage: '', time_of_day: '08:00', repeat_daily: true })
  const [isSaving, setIsSaving] = useState(false)
  const [toast, setToast] = useState('')
  const [offlineMode, setOfflineMode] = useState(!navigator.onLine)
  const reminders = remindersApi.data?.items || []

  useEffect(() => {
    const networkHandler = (event) => {
      if (typeof event?.detail?.offline === 'boolean') setOfflineMode(event.detail.offline)
    }
    window.addEventListener('moracare:network', networkHandler)
    return () => window.removeEventListener('moracare:network', networkHandler)
  }, [])

  useEffect(() => {
    if (remindersApi.loading) return
    const cached = getLocal('moracare_reminders', [])
    if (Array.isArray(cached) && cached.length > 0) {
      remindersApi.setData({ items: cached })
      return
    }
    if ((remindersApi.data?.items || []).length === 0) {
      remindersApi.setData({ items: SAMPLE_REMINDERS })
      saveLocal('moracare_reminders', SAMPLE_REMINDERS)
    }
  }, [remindersApi.loading])

  useEffect(() => {
    if (!offlineMode) return
    const cached = getLocal('moracare_reminders', SAMPLE_REMINDERS)
    remindersApi.setData({ items: cached.length ? cached : SAMPLE_REMINDERS })
  }, [offlineMode])

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    const completionMap = JSON.parse(localStorage.getItem('moracare_reminder_completion_dates') || '{}')
    reminders.forEach((reminder) => {
      if (reminder.repeat_daily && reminder.is_completed && completionMap[reminder.id] && completionMap[reminder.id] !== today) {
        patientService.completeReminderV2(reminder.id, false).then(() => remindersApi.execute()).catch(() => {})
      }
    })
  }, [remindersApi.data])

  const addReminder = async () => {
    if (!form.medicine_name.trim()) {
      setToast('Medicine name is required')
      return
    }
    try {
      setIsSaving(true)
      const response = !offlineMode
        ? await patientService.addReminderV2(form)
        : { item: { ...form, id: `offline-${Date.now()}`, is_completed: false } }
      remindersApi.setData((prev) => ({ ...(prev || {}), items: [...(prev?.items || []), response.item] }))
      saveLocal('moracare_reminders', [...(remindersApi.data?.items || []), response.item])
      setForm({ medicine_name: '', dosage: '', time_of_day: '08:00', repeat_daily: true })
      setToast('Reminder saved')
    } catch (error) {
      const localItem = { ...form, id: `offline-${Date.now()}`, is_completed: false }
      const next = [...(remindersApi.data?.items || []), localItem]
      remindersApi.setData({ items: next })
      saveLocal('moracare_reminders', next)
      setOfflineMode(true)
      setToast(formatApiError(error, 'Unable to save reminder'))
    } finally {
      setIsSaving(false)
    }
  }

  const toggleReminder = async (reminder, checked) => {
    try {
      if (!offlineMode && !isLocalReminderId(reminder.id)) {
        await patientService.completeReminderV2(reminder.id, checked)
      }
      const today = new Date().toISOString().slice(0, 10)
      const completionMap = JSON.parse(localStorage.getItem('moracare_reminder_completion_dates') || '{}')
      completionMap[reminder.id] = checked ? today : null
      localStorage.setItem('moracare_reminder_completion_dates', JSON.stringify(completionMap))
      const updated = (remindersApi.data?.items || []).map((item) => (item.id === reminder.id ? { ...item, is_completed: checked } : item))
      remindersApi.setData((prev) => ({
        ...(prev || {}),
        items: updated,
      }))
      saveLocal('moracare_reminders', updated)
    } catch (error) {
      const updated = (remindersApi.data?.items || []).map((item) => (item.id === reminder.id ? { ...item, is_completed: checked } : item))
      remindersApi.setData({ items: updated })
      saveLocal('moracare_reminders', updated)
      setOfflineMode(true)
      setToast(formatApiError(error, 'Unable to update reminder'))
    }
  }

  const deleteReminder = async (reminderId) => {
    const next = (remindersApi.data?.items || []).filter((item) => item.id !== reminderId)
    remindersApi.setData({ items: next })
    saveLocal('moracare_reminders', next)
    setToast('Reminder deleted')
  }

  return (
    <div className="space-y-4">
      <DashboardHeading title="Reminder" subtitle="Manage medication reminders and follow doctor diet suggestions." />
      {offlineMode ? <p className="text-xs text-slate-500">Offline mode</p> : null}
      {toast ? <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700">{toast}</div> : null}
      <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
        <p className="text-sm font-semibold text-slate-900">Medication Reminder</p>
        <div className="mt-3 grid gap-2 md:grid-cols-5">
          <input value={form.medicine_name} onChange={(e) => setForm((p) => ({ ...p, medicine_name: e.target.value }))} placeholder="Medicine name" className="rounded-xl border border-border px-3 py-2 text-sm" />
          <input value={form.dosage} onChange={(e) => setForm((p) => ({ ...p, dosage: e.target.value }))} placeholder="Dosage" className="rounded-xl border border-border px-3 py-2 text-sm" />
          <input type="time" value={form.time_of_day} onChange={(e) => setForm((p) => ({ ...p, time_of_day: e.target.value }))} className="rounded-xl border border-border px-3 py-2 text-sm" />
          <label className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
            <input type="checkbox" checked={form.repeat_daily} onChange={(e) => setForm((p) => ({ ...p, repeat_daily: e.target.checked }))} />
            Repeat daily
          </label>
          <button onClick={addReminder} disabled={isSaving} className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{isSaving ? 'Saving...' : 'Add'}</button>
        </div>
        <div className="mt-4 space-y-2">
          {reminders.map((r) => (
            <label key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={Boolean(r.is_completed)}
                  onChange={(e) => toggleReminder(r, e.target.checked)}
                />
                <span className={r.is_completed ? 'text-slate-500 line-through' : 'text-slate-800'}>
                  {r.medicine_name} - {r.dosage || '--'} - {r.time_of_day}
                </span>
                {r.repeat_daily ? <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">Repeat</span> : null}
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.is_completed ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {r.is_completed ? 'Completed' : 'Pending'}
                </span>
                <button type="button" onClick={() => deleteReminder(r.id)} className="rounded-md border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-white">
                  Delete
                </button>
              </div>
            </label>
          ))}
          {reminders.length === 0 ? <p className="text-sm text-slate-500">No reminders added.</p> : null}
        </div>
      </div>
      <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
        <p className="text-sm font-semibold text-slate-900">Diet Suggestions</p>
        <DietSuggestionsBlock />
      </div>
    </div>
  )
}

function DietSuggestionsBlock() {
  const dietsApi = useApi(patientService.getDietSuggestions, [])
  const items = dietsApi.data?.items?.length ? dietsApi.data.items : SAMPLE_DIETS
  return (
    <div className="mt-3 space-y-3 text-sm text-slate-700">
      {items.map((item) => (
        <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <p className="font-medium text-slate-900">{item.diet_text}</p>
          {item.meal_plan ? (
            <p className="mt-2 text-xs leading-5 text-slate-600">
              <span className="font-semibold text-slate-700">Meal plan: </span>
              {item.meal_plan}
            </p>
          ) : null}
          {item.restrictions ? (
            <p className="mt-1 text-xs leading-5 text-slate-600">
              <span className="font-semibold text-slate-700">Restrictions: </span>
              {item.restrictions}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export function PatientChatPage() {
  const { user } = useAuth()
  const [draft, setDraft] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const messagesApi = useApi(() => (user?.id ? messagesService.listForPatient(user.id) : Promise.resolve({ items: [] })), [user?.id])
  const [localMessages, setLocalMessages] = useState([])
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    setLocalMessages(messagesApi.data?.items || [])
  }, [messagesApi.data])

  useEffect(() => {
    if (!listRef.current) return
    listRef.current.scrollTop = listRef.current.scrollHeight
  }, [localMessages])

  const send = async () => {
    const body = draft.trim()
    if (!user?.id || !body) return
    const sent = await messagesService.sendToPatient(user.id, body)
    setLocalMessages((prev) => [...prev, sent.item])
    setDraft('')
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <DashboardHeading title="Doctor Chat" subtitle="Secure messaging with your care team." />
        <button
          onClick={() => setConfirmClear(true)}
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
        >
          Clear Chat
        </button>
      </div>
      <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
        <div ref={listRef} className="max-h-80 space-y-3 overflow-auto">
          {localMessages.map((msg) => (
            <div key={msg.id} className={`max-w-md rounded-xl p-3 text-sm ${msg.sender_id === user?.id ? 'ml-auto bg-blue-50 text-slate-700' : 'bg-slate-100 text-slate-700'}`}>
              {msg.body}
            </div>
          ))}
          {localMessages.length === 0 ? <p className="text-sm text-slate-500">No messages yet</p> : null}
        </div>
        <div className="mt-4 flex gap-2">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            className="w-full rounded-xl border border-border px-4 py-2.5 text-sm outline-none"
            placeholder="Type your message..."
          />
          <button onClick={send} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">Send</button>
        </div>
      </div>
      {confirmClear ? (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/50 bg-white/35 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur-2xl">
            <p className="text-base font-semibold text-slate-900">Clear all messages in this conversation? This action cannot be undone.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setConfirmClear(false)} className="rounded-xl border border-white/70 bg-white/65 px-4 py-2 text-sm font-medium text-slate-700">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!user?.id) return
                  await messagesService.clearForPatient(user.id)
                  setLocalMessages([])
                  setConfirmClear(false)
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Clear
              </button>
            </div>
          </div>
          <button type="button" onClick={() => setConfirmClear(false)} className="absolute inset-0 -z-10" />
        </div>
      ) : null}
    </div>
  )
}
