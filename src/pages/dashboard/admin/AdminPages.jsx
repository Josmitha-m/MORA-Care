import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartCard from '../../../components/dashboard/ChartCard'
import DashboardHeading from '../../../components/dashboard/DashboardHeading'
import FilterBar from '../../../components/forms/FilterBar'
import GlassStatCard from '../../../components/dashboard/GlassStatCard'
import Modal from '../../../components/ui/Modal'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import TableCard from '../../../components/dashboard/TableCard'
import { useApi } from '../../../hooks/useApi'
import { adminService } from '../../../services/adminService'
import { deviceService } from '../../../services/deviceService'
import { analyticsService } from '../../../services/analyticsService'

function RemoveConfirmModal({ open, title, message, loading, onCancel, onConfirm }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="w-full max-w-md rounded-3xl border border-white/20 p-6 shadow-2xl"
        style={{ background: 'rgba(255,255,255,0.08)', backdropFilter: 'blur(18px)' }}
      >
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <p className="mt-2 text-sm text-slate-200">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/20 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="rounded-xl border border-rose-200/40 bg-rose-500/30 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/40 disabled:opacity-60"
          >
            {loading ? 'Removing...' : 'Remove'}
          </button>
        </div>
      </motion.div>
    </div>
  )
}

export function AdminDashboardPage() {
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [removingDoctorId, setRemovingDoctorId] = useState('')
  const [removingPatientId, setRemovingPatientId] = useState('')
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState({ open: false, type: null, row: null })
  const [removedDoctorIds, setRemovedDoctorIds] = useState(() => new Set())
  const [removedPatientIds, setRemovedPatientIds] = useState(() => new Set())
  const { data: summary, execute: refreshSummary, setData: setSummaryData } = useApi(adminService.dashboardSummary, [])
  const { data: doctorsData, execute: refreshDoctors, setData: setDoctorsData } = useApi(
    () => adminService.doctors({ search, status: statusFilter }),
    [search, statusFilter],
  )
  const { data: patientsData, execute: refreshPatients, setData: setPatientsData } = useApi(
    () => adminService.patients({ search, district, status: statusFilter }),
    [search, district, statusFilter],
  )
  const { data: alertsData } = useApi(() => adminService.alerts({ limit: 10 }), [])
  const { data: devicesData } = useApi(() => adminService.devices({ search, status: statusFilter }), [search, statusFilter])
  const { data: analyticsData } = useApi(adminService.analytics, [])

  const doctors = doctorsData?.items || []
  const addToast = (text) => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev, { id, text }])
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 2600)
  }

  const patients = patientsData?.items || []
  const visibleDoctors = doctors.filter((d) => !removedDoctorIds.has(d.id))
  const visiblePatients = patients.filter((p) => !removedPatientIds.has(p.patient_id) && !removedDoctorIds.has(p.doctor_id))
  const alerts = alertsData?.items || []
  const districtCounts = analyticsData?.regional_patient_counts || []
  const revenueData = analyticsData?.revenue_trend || []

  const districtOptions = useMemo(() => {
    const list = districtCounts.map((d) => d.name).filter(Boolean)
    return [...new Set(list)]
  }, [districtCounts])

  const stats = [
    { title: 'Total Doctors', value: summary?.total_doctors ?? '--' },
    { title: 'Total Patients', value: summary?.total_patients ?? '--' },
    { title: 'High Risk Cases', value: summary?.high_risk_cases ?? '--' },
    { title: 'Active Devices', value: summary?.active_devices ?? '--' },
  ]
  const extraStats = [
    ...(summary?.revenue_total != null ? [{ title: 'Revenue', value: summary?.revenue_total }] : []),
    ...(summary?.plan_status ? [{ title: 'Plan Status', value: summary?.plan_status }] : []),
  ]

  const refreshDashboard = async () => {
    await Promise.allSettled([refreshSummary(), refreshDoctors(), refreshPatients()])
  }

  const bumpSummary = (deltaDoctors = 0, deltaPatients = 0) => {
    setSummaryData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        total_doctors: Math.max(0, (prev.total_doctors ?? 0) + deltaDoctors),
        total_patients: Math.max(0, (prev.total_patients ?? 0) + deltaPatients),
      }
    })
  }

  const handleRemoveDoctor = async (doctorUserId) => {
    setRemovingDoctorId(doctorUserId)
    try {
      const result = await adminService.unlinkDoctor(doctorUserId)
      setRemovedDoctorIds((prev) => {
        const next = new Set(prev)
        next.add(doctorUserId)
        return next
      })
      setDoctorsData((prev) => {
        if (!prev?.items) return prev
        return {
          ...prev,
          items: prev.items.filter((d) => d.id !== doctorUserId),
          count: Math.max(0, (prev.count ?? prev.items.length) - 1),
        }
      })
      setPatientsData((prev) => {
        if (!prev?.items) return prev
        const removedByDoctor = prev.items.filter((p) => p.doctor_id === doctorUserId).length
        if (removedByDoctor > 0) bumpSummary(0, -removedByDoctor)
        return {
          ...prev,
          items: prev.items.filter((p) => p.doctor_id !== doctorUserId),
          count: Math.max(0, (prev.count ?? prev.items.length) - removedByDoctor),
        }
      })
      bumpSummary(-1, 0)
      addToast('Doctor removed successfully')
      if ((result?.linked_patients_removed ?? 0) > 0) addToast('Linked patients removed successfully')
      await refreshDashboard()
    } catch (err) {
      console.error('Unable to remove doctor', err)
      addToast('Unable to remove doctor')
    } finally {
      setRemovingDoctorId('')
      setConfirmState({ open: false, type: null, row: null })
    }
  }

  const handleRemovePatient = async (row) => {
    setRemovingPatientId(row.patient_id)
    try {
      await adminService.unlinkPatient({ patient_id: row.patient_id, type: row.type || 'patient' })
      setRemovedPatientIds((prev) => {
        const next = new Set(prev)
        next.add(row.patient_id)
        return next
      })
      setPatientsData((prev) => {
        if (!prev?.items) return prev
        return {
          ...prev,
          items: prev.items.filter((p) => p.patient_id !== row.patient_id),
          count: Math.max(0, (prev.count ?? prev.items.length) - 1),
        }
      })
      setDoctorsData((prev) => {
        if (!prev?.items || !row.doctor_id) return prev
        return {
          ...prev,
          items: prev.items.map((d) =>
            d.id === row.doctor_id
              ? { ...d, linked_patients_count: Math.max(0, (d.linked_patients_count ?? 0) - 1) }
              : d,
          ),
        }
      })
      bumpSummary(0, -1)
      addToast('Patient removed successfully')
      await refreshDashboard()
    } catch (err) {
      console.error('Unable to remove patient', err)
      addToast('Unable to remove patient')
    } finally {
      setRemovingPatientId('')
      setConfirmState({ open: false, type: null, row: null })
    }
  }

  return (
    <div className="space-y-5">
      <DashboardHeading title="Admin / Hospital Dashboard" subtitle="Real-time operations across doctors, patients, devices, and billing." />
      {toasts.length > 0 ? (
        <div className="space-y-2">
          {toasts.map((t) => (
            <div key={t.id} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700">
              {t.text}
            </div>
          ))}
        </div>
      ) : null}
      <section className="card-base mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <input
            className="input-base md:col-span-2"
            placeholder="Search doctor / patient / device"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search doctor / patient / device"
          />
          <select className="input-base" aria-label="District" value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">District</option>
            {districtOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <select className="input-base" aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="high-risk">High Risk</option>
          </select>
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <GlassStatCard key={s.title} {...s} />
        ))}
      </div>
      {extraStats.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {extraStats.map((s) => (
            <GlassStatCard key={s.title} {...s} />
          ))}
        </div>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-2">
        <TableCard
          title="Doctors Table"
          columns={['Doctor ID', 'Name', 'Specialty', 'Linked Patients Count', 'Status', 'Actions']}
          rows={visibleDoctors.map((d) => [
            d.doctor_id || d.id,
            d.full_name || '--',
            d.specialization || '--',
            d.linked_patients_count ?? 0,
            <StatusBadge key={d.id} level={d.is_active ? 'success' : 'warning'} text={d.status || (d.is_active ? 'Active' : 'Inactive')} />,
            <button
              key={`rm-${d.id}`}
              type="button"
              onClick={() => setConfirmState({ open: true, type: 'doctor', row: d })}
              disabled={removingDoctorId === d.id}
              className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
            >
              {removingDoctorId === d.id ? 'Removing...' : 'Remove'}
            </button>,
          ])}
        />
        <TableCard
          title="Patients Overview Table"
          columns={['Patient ID', 'Name', 'Week / Days', 'Risk Level', 'Last Sync', 'Actions']}
          rows={visiblePatients.map((p) => [
            p.patient_code || p.patient_id,
            p.full_name || '--',
            p.period_label || '--',
            <StatusBadge
              key={p.patient_id}
              level={p.risk_level === 'High' ? 'danger' : p.risk_level === 'Medium' ? 'warning' : 'success'}
              text={p.risk_level || 'Low'}
            />,
            p.last_sync ? new Date(p.last_sync).toLocaleString() : '--',
            <button
              key={`rm-p-${p.patient_id}`}
              type="button"
              onClick={() => setConfirmState({ open: true, type: 'patient', row: p })}
              disabled={removingPatientId === p.patient_id}
              className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
            >
              {removingPatientId === p.patient_id ? 'Removing...' : 'Remove'}
            </button>,
          ])}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Device Status Cards">
          <div className="grid gap-3 text-sm md:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3">Assigned Belts: {devicesData?.assigned_devices ?? summary?.assigned_devices ?? 0}</div>
            <div className="rounded-xl bg-slate-50 p-3">Unassigned: {devicesData?.unassigned_devices ?? summary?.unassigned_devices ?? 0}</div>
            <div className="rounded-xl bg-slate-50 p-3">Battery Low: {devicesData?.low_battery_devices ?? summary?.low_battery_devices ?? 0}</div>
            <div className="rounded-xl bg-slate-50 p-3">Faulty: {devicesData?.faulty_devices ?? summary?.faulty_devices ?? 0}</div>
          </div>
        </ChartCard>
        {districtCounts.length > 0 ? (
          <ChartCard title="Regional Analytics Chart">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtCounts}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="patients" fill="#60A5FA" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        ) : null}
        {revenueData.length > 0 ? (
          <div className="xl:col-span-2">
            <ChartCard title="Revenue Chart">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Line dataKey="revenue" stroke="#F9A8D4" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>
        ) : null}
      </div>
      <TableCard
        title="Critical Alerts Queue"
        columns={['Alert', 'Priority', 'Time']}
        rows={alerts.map((a) => [
          a.message,
          <StatusBadge key={a.id} level={a.priority || 'success'} text={(a.severity || '').toUpperCase() || 'LOW'} />,
          a.time ? new Date(a.time).toLocaleString() : '--',
        ])}
      />
      <RemoveConfirmModal
        open={confirmState.open}
        title="Confirm Removal"
        message={confirmState.type === 'doctor' ? 'Remove this doctor from hospital?' : 'Remove this patient from hospital?'}
        loading={
          confirmState.type === 'doctor'
            ? removingDoctorId === confirmState.row?.id
            : removingPatientId === confirmState.row?.patient_id
        }
        onCancel={() => setConfirmState({ open: false, type: null, row: null })}
        onConfirm={() => {
          if (confirmState.type === 'doctor' && confirmState.row?.id) handleRemoveDoctor(confirmState.row.id)
          if (confirmState.type === 'patient' && confirmState.row) handleRemovePatient(confirmState.row)
        }}
      />
    </div>
  )
}

export function AdminDoctorsPage() {
  const [open, setOpen] = useState(false)
  const [doctorId, setDoctorId] = useState('')
  const [linkError, setLinkError] = useState('')
  const [linking, setLinking] = useState(false)
  const { data, execute } = useApi(() => adminService.doctors({}), [])
  const rows = data?.items || []

  const handleLinkDoctor = async (e) => {
    e.preventDefault()
    const doctorCode = doctorId.trim().toUpperCase()
    if (!doctorCode) {
      setLinkError('Doctor ID is required')
      return
    }
    setLinking(true)
    setLinkError('')
    try {
      await adminService.linkDoctorById({ doctor_id: doctorCode })
      await execute()
      setDoctorId('')
      setOpen(false)
    } catch (err) {
      setLinkError(err?.response?.data?.detail || 'Doctor ID not found')
    } finally {
      setLinking(false)
    }
  }

  return (
    <div className="space-y-4">
      <DashboardHeading title="Doctors" subtitle="Manage doctor accounts and activity." />
      <div className="rounded-2xl border border-border bg-white p-4 shadow-soft">
        <button onClick={() => setOpen(true)} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Add Doctor</button>
      </div>
      <TableCard
        title="Doctor Directory"
        columns={['ID', 'Name', 'Specialty', 'Status']}
        rows={rows.map((d) => [d.id, d.full_name || d.name, d.specialization || d.specialty, <StatusBadge key={d.id} level={d.is_active === false ? 'warning' : 'success'} text={d.is_active === false ? 'Inactive' : d.status || 'Active'} />])}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Add Doctor">
        <form className="space-y-3" onSubmit={handleLinkDoctor}>
          <input
            className="input-base"
            placeholder="Doctor ID (e.g. DOC-1001)"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
          />
          {linkError ? <p className="text-xs text-rose-600">{linkError}</p> : null}
          <button type="submit" className="btn-primary w-full" disabled={linking}>
            {linking ? 'Linking...' : 'Link Doctor'}
          </button>
        </form>
      </Modal>
    </div>
  )
}

export function AdminPatientsPage() {
  const [open, setOpen] = useState(false)
  const { data } = useApi(() => adminService.patients({}), [])
  const rows = data?.items || []
  return (
    <div className="space-y-4">
      <DashboardHeading title="Patients" subtitle="Search, filter, and export patient data." />
      <FilterBar
        searchPlaceholder="Search patients"
        filters={[
          { label: 'District', options: ['North', 'South', 'East', 'West'] },
          { label: 'Risk', options: ['Low', 'Medium', 'High'] },
        ]}
      />
      <div className="rounded-2xl border border-border bg-white p-4 shadow-soft">
        <div className="flex flex-wrap gap-2">
          <button className="rounded-lg border border-border px-3 py-1.5 text-xs">Filter High Risk</button>
          <button className="rounded-lg border border-border px-3 py-1.5 text-xs">Export CSV</button>
          <button onClick={() => setOpen(true)} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs text-white">Add Patient</button>
        </div>
      </div>
      <TableCard title="Patient Master Table" columns={['ID', 'Name', 'Week / Days', 'District']} rows={rows.map((p) => [p.patient_code || p.id, p.full_name || p.name, p.period_label || p.pregnancy_week || p.week || '--', p.district || '--'])} />
      <Modal open={open} onClose={() => setOpen(false)} title="Add Patient Modal">
        <form className="space-y-3">
          <input className="input-base" placeholder="Patient Name" />
          <input className="input-base" placeholder="Phone Number" />
          <input className="input-base" placeholder="Pregnancy Week" />
          <button type="button" className="btn-primary w-full">Create Patient</button>
        </form>
      </Modal>
    </div>
  )
}

export function AdminDevicesPage() {
  const [open, setOpen] = useState(false)
  const { data } = useApi(deviceService.list, [])
  const { data: deviceStats } = useApi(() => adminService.devices({}), [])
  const list = data?.items || []
  return (
    <div className="space-y-4">
      <DashboardHeading title="Devices" subtitle="Track wearable belt assignment and health." />
      <div className="grid gap-4 md:grid-cols-4">
        {[
          `Assigned Belts ${deviceStats?.assigned_devices ?? 0}`,
          `Unassigned ${deviceStats?.unassigned_devices ?? 0}`,
          `Battery Low ${deviceStats?.low_battery_devices ?? 0}`,
          `Faulty ${deviceStats?.faulty_devices ?? 0}`,
        ].map((x) => (
          <GlassStatCard key={x} title={x.split(' ').slice(0, -1).join(' ')} value={x.split(' ').at(-1)} />
        ))}
      </div>
      <TableCard
        title="Device Inventory"
        columns={['Device ID', 'Firmware', 'Assigned User', 'Battery']}
        rows={list.map((d) => [d.device_code || d.id, d.firmware_version || d.firmware, d.assigned_patient_id || d.user || 'Unassigned', d.battery_level ? `${d.battery_level}%` : d.battery || '--'])}
      />
      <button onClick={() => setOpen(true)} className="btn-secondary">Device Assign Modal</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Device Assign Modal">
        <form className="space-y-3">
          <input className="input-base" placeholder="Device ID" />
          <input className="input-base" placeholder="Assign to user" />
          <button type="button" className="btn-primary w-full">Assign Device</button>
        </form>
      </Modal>
    </div>
  )
}

export function AdminAlertsPage() {
  const { data } = useApi(() => adminService.alerts({ limit: 50 }), [])
  const rows = data?.items || []
  return (
    <div className="space-y-4">
      <DashboardHeading title="Alerts Center" subtitle="Institution-wide critical event dashboard." />
      <TableCard
        title="Alerts Feed"
        columns={['Alert', 'Priority', 'Time']}
        rows={rows.map((a) => [a.message, (a.severity || 'low').toUpperCase(), a.time ? new Date(a.time).toLocaleString() : '--'])}
      />
    </div>
  )
}

export function AdminReportsPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Reports" subtitle="Hospital performance and outcome exports." />
      <TableCard title="Available Reports" columns={['Report', 'Action']} rows={[['Monthly Outcome', 'Download'], ['Escalation Log', 'Download']]} />
    </div>
  )
}

export function AdminAnalyticsPage() {
  const { data } = useApi(analyticsService.adminDashboard, [])
  const { data: adminAnalytics } = useApi(adminService.analytics, [])
  const regional = adminAnalytics?.regional_patient_counts || []
  const revenueData = adminAnalytics?.revenue_trend || []
  return (
    <div className="space-y-4">
      <DashboardHeading title="Analytics" subtitle="District and growth analytics across programs." />
      <div className="rounded-2xl border border-border bg-white p-4 text-sm text-slate-600 shadow-soft">
        Total Patients: {data?.total_patients ?? '--'} | Critical Alerts: {data?.critical_alerts ?? '--'} | Active Devices: {data?.active_devices ?? '--'}
      </div>
      <ChartCard title="District Growth Trends">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={regional}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Line dataKey="patients" stroke="#60A5FA" strokeWidth={2} />
              {revenueData.length > 0 ? <Line dataKey="revenue" stroke="#F9A8D4" strokeWidth={2} /> : null}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  )
}

export function AdminBillingPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Billing" subtitle="Manage plans and invoice operations." />
      <div className="grid gap-4 md:grid-cols-3">
        {['Clinic Starter', 'PHC Professional', 'Enterprise Hospital'].map((p) => (
          <div key={p} className="rounded-2xl border border-border bg-white p-5 shadow-soft">
            <p className="font-semibold text-slate-900">{p}</p>
            <button className="mt-3 rounded-lg border border-border px-3 py-1.5 text-xs">View Plan</button>
          </div>
        ))}
      </div>
      <TableCard
        title="Invoices"
        columns={['Invoice', 'Period', 'Amount', 'Status']}
        rows={[
          ['INV-1201', 'Apr 2026', '₹4,99,000', 'Paid'],
          ['INV-1202', 'May 2026', '₹5,12,000', 'Pending'],
        ]}
      />
    </div>
  )
}
