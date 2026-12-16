import { useEffect, useMemo, useRef, useState } from 'react'
import { Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, BarChart, Bar, AreaChart, Area } from 'recharts'
import ChartCard from '../../../components/dashboard/ChartCard'
import DashboardHeading from '../../../components/dashboard/DashboardHeading'
import Drawer from '../../../components/ui/Drawer'
import FilterBar from '../../../components/forms/FilterBar'
import GlassStatCard from '../../../components/dashboard/GlassStatCard'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import TableCard from '../../../components/dashboard/TableCard'
import { useApi } from '../../../hooks/useApi'
import { doctorService } from '../../../services/doctorService'
import { messagesService } from '../../../services/messagesService'
import { reportsService } from '../../../services/reportsService'
import { alertsService } from '../../../services/alertsService'
import { formatApiError } from '../../../utils/formatApiError'
import { isFirebaseConfigured } from '../../../firebase'
import { subscribeRealtimePath } from '../../../services/firebaseService'

export function DoctorDashboardPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const { data } = useApi(doctorService.dashboardSummary, [])
  const patientsApi = useApi(() => doctorService.getPatients({}), [])
  const vitalsApi = useApi(doctorService.getVitalsSummary, [])
  const patientRows = useMemo(() => {
    const rows = patientsApi.data?.items || []
    if (!searchQuery.trim()) return rows
    const q = searchQuery.toLowerCase()
    return rows.filter((row) => (row.name || '').toLowerCase().includes(q) || (row.patient_code || '').toLowerCase().includes(q))
  }, [patientsApi.data, searchQuery])
  const alertFeed = useMemo(() => data?.recent_alerts || [], [data])
  const vitalsTrend = vitalsApi.data?.items || []
  const stats = [
    { title: 'Total Patients', value: data?.total_patients ?? 0 },
    { title: 'High Risk Today', value: data?.high_risk_today ?? 0 },
    { title: 'Pending Alerts', value: data?.pending_alerts ?? 0 },
    { title: 'Appointments Today', value: data?.appointments_today ?? 0 },
  ]
  return (
    <div className="space-y-5">
      <DashboardHeading title="Doctor Dashboard" subtitle="Prioritize high-risk patients and optimize clinical response." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <GlassStatCard key={s.title} {...s} />
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-white p-4 shadow-soft">
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search patient by name or unique ID"
          className="w-full rounded-xl border border-border px-3 py-2 text-sm"
        />
      </div>
      {patientRows.length > 0 ? (
        <TableCard
          title="Patients Table"
          columns={['Patient ID', 'Name', 'Week', 'Risk', 'Last Active']}
          rows={patientRows.map((p) => [
            p.patient_code,
            p.name,
            p.pregnancy_week ?? '--',
            <StatusBadge key={p.patient_id} level={p.risk === 'high' ? 'danger' : p.risk === 'medium' ? 'warning' : 'success'} text={p.risk} />,
            'Just now',
          ])}
        />
      ) : null}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title="High Risk Queue">
          {alertFeed.length === 0 ? <p className="text-sm text-slate-500">No active alerts.</p> : null}
          <div className="space-y-3">
            {alertFeed.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <p className="text-sm text-slate-700">{a.message}</p>
                <StatusBadge level={a.severity === 'critical' || a.severity === 'high' ? 'danger' : a.severity === 'medium' ? 'warning' : 'success'} text={a.severity} />
              </div>
            ))}
          </div>
        </ChartCard>
        <ChartCard title="Upcoming Appointments">
          {!(data?.upcoming_appointments || []).length ? (
            <p className="text-sm text-slate-500">No upcoming appointments.</p>
          ) : (
            <div className="space-y-2">
              {data.upcoming_appointments.map((appt) => (
                <div key={appt.id} className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  <p className="font-medium">{appt.patient_name} ({appt.patient_code})</p>
                  <p className="text-xs text-slate-500">{new Date(appt.scheduled_at).toLocaleString()} - {appt.status}</p>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
        <ChartCard title="Vitals Trends Chart">
          <div className="h-56">
            {vitalsTrend.length === 0 ? (
              <div className="grid h-full place-items-center text-sm text-slate-500">No vitals data available</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={vitalsTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Area dataKey="heart" stroke="#60A5FA" fill="#dbeafe" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>
        <ChartCard title="Postpartum Recovery Summaries">
          {!(data?.recovery_summaries || []).length ? (
            <p className="text-sm text-slate-500">No linked postpartum patients.</p>
          ) : (
            <div className="space-y-2">
              {data.recovery_summaries.map((item) => (
                <div key={`${item.unique_id}-${item.delivery_date || 'na'}`} className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  <p className="font-medium">{item.patient_name} ({item.unique_id || '--'})</p>
                  <p className="text-xs text-slate-500">
                    Delivery: {item.delivery_date ? new Date(item.delivery_date).toLocaleDateString() : '--'} | Days: {item.days_postpartum ?? '--'} | {item.recovery_status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  )
}

function normalizePatientFirebaseNodeKey(code) {
  return String(code ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/^\/+/, '')
    .toLowerCase()
}

function formatDoctorCardVitalHr(snapshot) {
  if (!snapshot) return '--'
  const v = Number(snapshot.heartrate ?? snapshot.heart_rate)
  return Number.isFinite(v) ? String(Math.round(v)) : '--'
}

function formatDoctorCardVitalSpo2(snapshot) {
  if (!snapshot) return '--'
  const v = Number(snapshot.spo2)
  return Number.isFinite(v) ? String(Math.round(v)) : '--'
}

function formatDoctorCardVitalTemp(snapshot) {
  if (!snapshot) return '--'
  const raw = snapshot.temperature
  if (raw == null || raw === '') return '--'
  const n = Number(raw)
  if (Number.isFinite(n)) return String(Math.round(n * 10) / 10)
  return String(raw)
}

function PatientVitalsLive({ patientCode }) {
  const [snapshot, setSnapshot] = useState(null)
  const nodeKey = useMemo(() => normalizePatientFirebaseNodeKey(patientCode), [patientCode])

  useEffect(() => {
    if (!isFirebaseConfigured() || !nodeKey) {
      setSnapshot(null)
      return undefined
    }
    const unsub = subscribeRealtimePath(
      nodeKey,
      (val) => {
        setSnapshot(val && typeof val === 'object' ? val : null)
      },
      () => {
        setSnapshot(null)
      },
    )
    return () => {
      if (typeof unsub === 'function') unsub()
    }
  }, [nodeKey])

  const hr = formatDoctorCardVitalHr(snapshot)
  const spo2 = formatDoctorCardVitalSpo2(snapshot)
  const temp = formatDoctorCardVitalTemp(snapshot)

  return (
    <>
      <div>HR: {hr}</div>
      <div>SpO2: {spo2}</div>
      <div>Temp: {temp}</div>
    </>
  )
}

export function DoctorPatientsPage() {
  const [open, setOpen] = useState(false)
  const [selectedPatientUserId, setSelectedPatientUserId] = useState('')
  const [showAddPatient, setShowAddPatient] = useState(false)
  const [savingPatient, setSavingPatient] = useState(false)
  const [toast, setToast] = useState('')
  const [patientLinkId, setPatientLinkId] = useState('')
  const patientsApi = useApi(() => doctorService.getPatients({}), [])
  const profileApi = useApi(
    () => (selectedPatientUserId ? doctorService.getPatientProfile(selectedPatientUserId) : Promise.resolve(null)),
    [selectedPatientUserId],
  )
  const [linkedPatients, setLinkedPatients] = useState([])
  const [removeCandidate, setRemoveCandidate] = useState(null)
  const list = linkedPatients

  useEffect(() => {
    setLinkedPatients(patientsApi.data?.items || [])
  }, [patientsApi.data])

  const linkPatient = async () => {
    const normalizedId = patientLinkId.trim().toUpperCase()
    if (!normalizedId) {
      setToast('Enter patient ID')
      return
    }
    setSavingPatient(true)
    try {
      if (normalizedId.startsWith('POS-')) {
        await doctorService.linkPostpartum(normalizedId)
      } else {
        await doctorService.linkPatient(normalizedId)
      }
      setToast('Patient linked successfully')
      setShowAddPatient(false)
      setPatientLinkId('')
      await patientsApi.execute()
    } catch (err) {
      setToast(formatApiError(err, 'Patient ID not found'))
    } finally {
      setSavingPatient(false)
    }
  }

  return (
    <div className="space-y-4">
      <DashboardHeading title="Patients" subtitle="Search, filter and review patient cards." />
      <div className="flex justify-end">
        <button onClick={() => setShowAddPatient(true)} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          + Add Patient
        </button>
      </div>
      <FilterBar
        searchPlaceholder="Search patient name"
        filters={[
          { label: 'Risk level', options: ['Low', 'Medium', 'High'] },
          { label: 'Sort by due date', options: ['Nearest', 'Farthest'] },
        ]}
      />
      {list.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-6 shadow-soft">
          <p className="text-lg font-semibold text-slate-900">No patients linked yet</p>
          <p className="mt-1 text-sm text-slate-600">Add your first patient to begin monitoring</p>
        </div>
      ) : null}
      <div className="space-y-4">
        {list.map((p) => (
          <div key={p.patient_id || p.id} className="w-full rounded-2xl border border-border bg-white p-6 shadow-soft">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs text-slate-500">{p.patient_code || p.id}</p>
                <p className="mt-1 font-semibold text-slate-900">{p.name}</p>
                <p className="text-sm text-slate-600">
                  {p.is_postpartum ? `Postpartum Day ${p.days_postpartum ?? '--'}` : `Week ${p.pregnancy_week || p.week || '--'}`}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Risk: {p.risk || '--'} | {p.is_postpartum ? `Recovery: ${p.recovery_status || '--'}` : 'Last active: Just now'}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <PatientVitalsLive patientCode={p.patient_code} />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSelectedPatientUserId(p.patient_user_id)
                    setOpen(true)
                  }}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs"
                >
                  View profile
                </button>
              <button className="rounded-lg border border-border px-3 py-1.5 text-xs">Chat</button>
                <button
                  onClick={() => setRemoveCandidate(p)}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700"
                >
                  Remove Patient
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <Drawer open={open} onClose={() => setOpen(false)} title="Patient Detail Panel">
        {!profileApi.data ? (
          <p className="text-sm text-slate-500">Loading patient details...</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-base font-semibold text-slate-900">{profileApi.data.name || '--'}</p>
                <p className="text-xs text-slate-500">{profileApi.data.unique_id || '--'}</p>
              </div>
              <StatusBadge level={profileApi.data.risk_level === 'high' ? 'danger' : profileApi.data.risk_level === 'medium' ? 'warning' : 'success'} text={profileApi.data.risk_level || '--'} />
            </div>
            <div className="grid gap-2 text-sm text-slate-700">
              <p>Phone: {profileApi.data.phone || '--'}</p>
              <p>Age: {profileApi.data.age ?? '--'}</p>
              <p>Pregnancy week: {profileApi.data.pregnancy_week ?? '--'}</p>
              <p>Last active: {profileApi.data.last_active || '--'}</p>
              <p>Assigned doctor: {profileApi.data.doctor_name || '--'}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              <div>Heart Rate: {profileApi.data.heart_rate ?? '--'}</div>
              <div>SpO2: {profileApi.data.spo2 ?? '--'}</div>
              <div>Temp: {profileApi.data.temperature ?? '--'}</div>
              <div>BP: {profileApi.data.bp || '--'}</div>
              <div>Weight: {profileApi.data.weight ?? '--'}</div>
            </div>
          </div>
        )}
      </Drawer>
      {showAddPatient ? (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-3xl border border-white/50 bg-white/35 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur-2xl">
            <h3 className="text-xl font-semibold text-slate-900">Link Patient</h3>
            <input
              value={patientLinkId}
              onChange={(e) => setPatientLinkId(e.target.value)}
              placeholder="PAT-... or POS-MALARKODI-5951"
              className="mt-4 w-full rounded-xl border border-white/90 bg-white/90 px-4 py-3 text-sm outline-none"
            />
            {toast ? <p className="mt-3 text-sm text-rose-600">{toast}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowAddPatient(false)} className="rounded-xl border border-white/70 bg-white/65 px-4 py-2 text-sm font-medium text-slate-700">
                Cancel
              </button>
              <button onClick={linkPatient} disabled={savingPatient} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
                {savingPatient ? 'Linking...' : 'Link Patient'}
              </button>
            </div>
          </div>
          <button type="button" onClick={() => setShowAddPatient(false)} className="absolute inset-0 -z-10" />
        </div>
      ) : null}
      {removeCandidate ? (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/50 bg-white/35 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur-2xl">
            <p className="text-base font-semibold text-slate-900">
              Remove {removeCandidate.name} from your linked patients?
            </p>
            <p className="mt-1 text-sm text-slate-600">This will not delete patient account.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setRemoveCandidate(null)} className="rounded-xl border border-white/70 bg-white/65 px-4 py-2 text-sm font-medium text-slate-700">
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await doctorService.removePatient(removeCandidate.patient_user_id)
                    setLinkedPatients((prev) => prev.filter((item) => item.patient_user_id !== removeCandidate.patient_user_id))
                    setToast('Patient removed successfully')
                  } catch (err) {
                    setToast(formatApiError(err, 'Unable to remove patient'))
                  } finally {
                    setRemoveCandidate(null)
                  }
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Remove
              </button>
            </div>
          </div>
          <button type="button" onClick={() => setRemoveCandidate(null)} className="absolute inset-0 -z-10" />
        </div>
      ) : null}
    </div>
  )
}

export function DoctorAlertsPage() {
  const alertsApi = useApi(alertsService.me, [])
  const alerts = alertsApi.data?.items || []
  return (
    <div className="space-y-4">
      <DashboardHeading title="Critical Alerts Center" subtitle="Escalations across active monitored pregnancies." />
      {alerts.length === 0 ? <div className="rounded-2xl border border-border bg-white p-5 text-sm text-slate-500 shadow-soft">No active alerts.</div> : null}
      {alerts.length > 0 ? (
        <TableCard
          title="Active Alerts"
          columns={['Issue', 'Priority', 'Time']}
          rows={alerts.map((a) => [
            a.message,
            <StatusBadge key={a.id} level={a.severity === 'critical' || a.severity === 'high' ? 'danger' : a.severity === 'medium' ? 'warning' : 'success'} text={a.severity} />,
            a.created_at ? new Date(a.created_at).toLocaleString() : '--',
          ])}
        />
      ) : null}
    </div>
  )
}

export function DoctorChatPage() {
  const threadsApi = useApi(messagesService.listThreads, [])
  const threads = threadsApi.data?.items || []
  const [activePatient, setActivePatient] = useState('')
  const messagesApi = useApi(() => (activePatient ? messagesService.listForPatient(activePatient) : Promise.resolve({ items: [] })), [activePatient])
  const [draft, setDraft] = useState('')
  const [localMessages, setLocalMessages] = useState([])
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    setLocalMessages(messagesApi.data?.items || [])
  }, [messagesApi.data])

  useEffect(() => {
    if (!listRef.current) return
    listRef.current.scrollTop = listRef.current.scrollHeight
  }, [localMessages, activePatient])

  useEffect(() => {
    if (!activePatient) return
    const stillExists = threads.some((thread) => thread.patient_user_id === activePatient)
    if (!stillExists) {
      setActivePatient('')
      setLocalMessages([])
    }
  }, [threads, activePatient])

  const send = async () => {
    const body = draft.trim()
    if (!activePatient || !body) return
    const sent = await messagesService.sendToPatient(activePatient, body)
    setLocalMessages((prev) => [...prev, sent.item])
    setDraft('')
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <DashboardHeading title="Chat" subtitle="Private conversation between you and linked patients." />
        <button
          onClick={() => setConfirmClear(true)}
          disabled={!activePatient}
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear Chat
        </button>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-white p-4 shadow-soft">
          <p className="text-sm font-semibold text-slate-900">Patients</p>
          <div className="mt-3 space-y-2">
            {threads.length === 0 ? <p className="text-sm text-slate-500">No patients linked yet</p> : null}
            {threads.map((thread) => (
              <button
                key={thread.patient_user_id}
                onClick={() => setActivePatient(thread.patient_user_id)}
                className={`w-full rounded-xl px-3 py-2 text-left text-sm ${activePatient === thread.patient_user_id ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-700'}`}
              >
                {thread.patient_name}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 shadow-soft lg:col-span-2">
          <div ref={listRef} className="h-80 space-y-2 overflow-auto rounded-xl bg-slate-50 p-3">
            {localMessages.map((msg) => (
              <div key={msg.id} className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${msg.sender_id === activePatient ? 'bg-white text-slate-700' : 'ml-auto bg-slate-900 text-white'}`}>
                {msg.body}
              </div>
            ))}
            {activePatient && localMessages.length === 0 ? <p className="text-sm text-slate-500">No messages yet</p> : null}
          </div>
          <div className="mt-3 flex gap-2">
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
              placeholder="Type message..."
              className="flex-1 rounded-xl border border-border px-3 py-2 text-sm"
            />
            <button onClick={send} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
              Send
            </button>
          </div>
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
                  if (!activePatient) return
                  await messagesService.clearForPatient(activePatient)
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

export function DoctorAppointmentsPage() {
  const appointmentsApi = useApi(doctorService.getAppointments, [])
  const appointments = appointmentsApi.data?.items || []
  return (
    <div className="space-y-4">
      <DashboardHeading title="Appointments" subtitle="Calendar view for todays clinical schedule." />
      {appointments.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-5 text-sm text-slate-500 shadow-soft">No appointments booked yet.</div>
      ) : (
        <TableCard
          title="Appointments"
          columns={['Patient', 'Time', 'Status']}
          rows={appointments.map((a) => [a.patient_name, new Date(a.scheduled_at).toLocaleString(), a.status])}
        />
      )}
    </div>
  )
}

export function DoctorReportsPage() {
  const { data } = useApi(reportsService.doctorSummary, [])
  const riskApi = useApi(doctorService.getRiskDistribution, [])
  const riskData = [
    { name: 'Low', value: riskApi.data?.low ?? 0, fill: '#22C55E' },
    { name: 'Medium', value: riskApi.data?.medium ?? 0, fill: '#F59E0B' },
    { name: 'High', value: riskApi.data?.high ?? 0, fill: '#EF4444' },
  ]
  const hasRiskData = riskData.some((item) => item.value > 0)
  return (
    <div className="space-y-4">
      <DashboardHeading title="Reports Export" subtitle="Generate summary exports for departments and auditors." />
      <div className="rounded-2xl border border-border bg-white p-4 text-sm text-slate-600 shadow-soft">
        Patients: {data?.total_patients ?? '--'} | High Risk: {data?.high_risk_patients ?? '--'} | Prescriptions: {data?.prescriptions_given ?? '--'}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Risk Distribution">
          <div className="h-64">
            {!hasRiskData ? (
              <div className="grid h-full place-items-center text-sm text-slate-500">No patient risk data available</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={riskData} dataKey="value" nameKey="name" outerRadius={90} />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>
        <TableCard title="Export Options" columns={['Type', 'Action']} rows={[['Patient Weekly Report', 'Export CSV'], ['Alert Escalation Log', 'Export PDF']]} />
      </div>
    </div>
  )
}

export function DoctorFixAppointmentPage() {
  const patientsApi = useApi(() => doctorService.getPatients({}), [])
  const appointmentsApi = useApi(doctorService.getAppointments, [])
  const [form, setForm] = useState({ patient_user_id: '', scheduled_date: '', scheduled_time: '', notes: '' })
  const [toast, setToast] = useState('')
  const [saving, setSaving] = useState(false)
  const patients = patientsApi.data?.items || []
  const appointments = appointmentsApi.data?.items || []

  const submit = async (e) => {
    e.preventDefault()
    if (!form.patient_user_id || !form.scheduled_date || !form.scheduled_time) {
      setToast('Select patient, date, and time')
      return
    }
    const local = new Date(`${form.scheduled_date}T${form.scheduled_time}:00`)
    const iso = local.toISOString()
    setSaving(true)
    try {
      await doctorService.fixAppointment({
        patient_user_id: form.patient_user_id,
        scheduled_at: iso,
        notes: form.notes,
      })
      setToast('Appointment fixed successfully')
      setForm({ patient_user_id: '', scheduled_date: '', scheduled_time: '', notes: '' })
      await Promise.all([appointmentsApi.execute(), patientsApi.execute()])
    } catch (err) {
      setToast(formatApiError(err, 'Unable to fix appointment'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <DashboardHeading title="Fix Appointment" subtitle="Schedule appointments for linked patients." />
      <form onSubmit={submit} className="rounded-2xl border border-border bg-white p-5 shadow-soft">
        <div className="grid gap-3 md:grid-cols-2">
          <select value={form.patient_user_id} onChange={(e) => setForm((p) => ({ ...p, patient_user_id: e.target.value }))} className="rounded-xl border border-border px-3 py-2 text-sm">
            <option value="">Select patient</option>
            {patients.map((p) => (
              <option key={p.patient_user_id} value={p.patient_user_id}>{p.name} ({p.patient_code})</option>
            ))}
          </select>
          <input type="date" value={form.scheduled_date} onChange={(e) => setForm((p) => ({ ...p, scheduled_date: e.target.value }))} className="rounded-xl border border-border px-3 py-2 text-sm" />
          <input type="time" value={form.scheduled_time} onChange={(e) => setForm((p) => ({ ...p, scheduled_time: e.target.value }))} className="rounded-xl border border-border px-3 py-2 text-sm" />
          <input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Notes" className="rounded-xl border border-border px-3 py-2 text-sm" />
        </div>
        <button type="submit" disabled={saving} className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
        {toast ? <p className="mt-3 text-sm text-slate-700">{toast}</p> : null}
      </form>
      <TableCard
        title="Upcoming Appointments"
        columns={['Patient', 'Time', 'Status']}
        rows={appointments.map((a) => [a.patient_name, new Date(a.scheduled_at).toLocaleString(), a.status])}
      />
    </div>
  )
}

export function DoctorDietSuggestionsPage() {
  const patientsApi = useApi(() => doctorService.getPatients({}), [])
  const [form, setForm] = useState({ patient_user_id: '', diet_text: '', meal_plan: '', restrictions: '', notes: '' })
  const [toast, setToast] = useState('')
  const [saving, setSaving] = useState(false)
  const patients = patientsApi.data?.items || []

  const submit = async (e) => {
    e.preventDefault()
    if (!form.patient_user_id || !form.diet_text.trim()) {
      setToast('Select patient and enter diet text')
      return
    }
    setSaving(true)
    try {
      await doctorService.addDietSuggestion(form)
      setToast('Diet suggestion saved')
      setForm({ patient_user_id: '', diet_text: '', meal_plan: '', restrictions: '', notes: '' })
      window.location.reload()
    } catch (err) {
      setToast(formatApiError(err, 'Unable to save diet suggestion'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <DashboardHeading title="Diet Suggestions" subtitle="Provide patient-specific diet guidance." />
      <form onSubmit={submit} className="rounded-2xl border border-border bg-white p-5 shadow-soft">
        <div className="grid gap-3 md:grid-cols-2">
          <select value={form.patient_user_id} onChange={(e) => setForm((p) => ({ ...p, patient_user_id: e.target.value }))} className="rounded-xl border border-border px-3 py-2 text-sm">
            <option value="">Select patient</option>
            {patients.map((p) => (
              <option key={p.patient_user_id} value={p.patient_user_id}>{p.name} ({p.patient_code})</option>
            ))}
          </select>
          <input value={form.diet_text} onChange={(e) => setForm((p) => ({ ...p, diet_text: e.target.value }))} placeholder="Diet text" className="rounded-xl border border-border px-3 py-2 text-sm" />
          <input value={form.meal_plan} onChange={(e) => setForm((p) => ({ ...p, meal_plan: e.target.value }))} placeholder="Meal plan" className="rounded-xl border border-border px-3 py-2 text-sm" />
          <input value={form.restrictions} onChange={(e) => setForm((p) => ({ ...p, restrictions: e.target.value }))} placeholder="Restrictions" className="rounded-xl border border-border px-3 py-2 text-sm" />
          <input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Notes" className="rounded-xl border border-border px-3 py-2 text-sm md:col-span-2" />
        </div>
        <button type="submit" disabled={saving} className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
        {toast ? <p className="mt-3 text-sm text-slate-700">{toast}</p> : null}
      </form>
    </div>
  )
}
