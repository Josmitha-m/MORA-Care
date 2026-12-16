import { useState } from 'react'
import { motion } from 'framer-motion'
import { Pencil } from 'lucide-react'
import DashboardHeading from '../../../components/dashboard/DashboardHeading'
import GlassStatCard from '../../../components/dashboard/GlassStatCard'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import TableCard from '../../../components/dashboard/TableCard'
import { useApi } from '../../../hooks/useApi'
import { postpartumService } from '../../../services/postpartumService'
import { formatApiError } from '../../../utils/formatApiError'

const postpartumStatValueClassName =
  '!text-base md:!text-lg !font-medium !leading-snug !text-slate-800'

export function PostpartumDashboardPage() {
  const dashboardApi = useApi(postpartumService.getDashboard, [])
  const data = dashboardApi.data || {}
  const [editDaysOpen, setEditDaysOpen] = useState(false)
  const [daysInput, setDaysInput] = useState('')
  const [daysSaving, setDaysSaving] = useState(false)
  const [daysError, setDaysError] = useState('')
  const daysDisplay = data.days_postpartum ?? '--'
  const nextCheckupDisplay = data.next_checkup_display || 'No appointment scheduled'

  const stats = [
    { title: 'Mother Name', value: data.mother_name || '--', valueClassName: postpartumStatValueClassName },
    { title: 'Recovery Status', value: data.recovery_status || '--', valueClassName: postpartumStatValueClassName },
    {
      title: 'Next Checkup',
      value: nextCheckupDisplay,
      valueClassName: postpartumStatValueClassName,
    },
    { title: 'Alerts Count', value: data.alerts_count ?? 0, valueClassName: postpartumStatValueClassName },
  ]

  const openDaysEditor = () => {
    setDaysInput(data.days_postpartum != null ? String(data.days_postpartum) : '')
    setDaysError('')
    setEditDaysOpen(true)
  }

  const saveDaysPostpartum = async () => {
    const t = String(daysInput).trim()
    if (!/^\d+$/.test(t)) {
      setDaysError('Enter a positive whole number of days')
      return
    }
    const n = parseInt(t, 10)
    if (n < 1) {
      setDaysError('Enter a positive whole number of days')
      return
    }
    setDaysSaving(true)
    setDaysError('')
    try {
      await postpartumService.updateDaysPostpartum({ days_postpartum: n })
      await dashboardApi.execute()
      setEditDaysOpen(false)
    } catch (err) {
      setDaysError(formatApiError(err, 'Unable to save'))
    } finally {
      setDaysSaving(false)
    }
  }

  const recoveryStatusLower = (data.recovery_status || '').toLowerCase()
  const recoveryBadgeLevel = recoveryStatusLower.includes('critical') || recoveryStatusLower.includes('poor')
    ? 'danger'
    : recoveryStatusLower.includes('watch') || recoveryStatusLower.includes('observe')
      ? 'warning'
      : 'success'

  const recoveryRows = [
    [
      'Recovery status',
      <StatusBadge key="recovery" level={recoveryBadgeLevel} text={data.recovery_status || 'Needs assessment'} />,
    ],
    ['Alerts logged', String(data.alerts_count ?? 0)],
    ['Next checkup', nextCheckupDisplay],
  ]

  return (
    <div className="space-y-5">
      <DashboardHeading title="Postpartum Dashboard" subtitle="Recovery tracking and early support signals." />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {stats.slice(0, 1).map((s) => (
          <GlassStatCard key={s.title} {...s} />
        ))}
        <GlassStatCard
          key="Days Postpartum"
          title="Days Postpartum"
          value={daysDisplay}
          valueClassName={postpartumStatValueClassName}
          trailing={
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                openDaysEditor()
              }}
              className="rounded-lg border border-white/60 bg-white/70 p-2 text-slate-600 shadow-sm transition hover:bg-white"
              aria-label="Edit days postpartum"
            >
              <Pencil size={16} />
            </button>
          }
        />
        {stats.slice(1).map((s) => (
          <GlassStatCard key={s.title} {...s} />
        ))}
      </div>
      <div className="w-full">
        <TableCard title="Recovery & Safety" columns={['Metric', 'Status']} rows={recoveryRows} />
      </div>

      {editDaysOpen ? (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md rounded-3xl border border-white/50 bg-white/95 p-6 shadow-2xl"
          >
            <p className="text-lg font-semibold text-slate-900">Days postpartum</p>
            <p className="mt-1 text-sm text-slate-600">Enter how many days since delivery (whole number).</p>
            <input
              type="number"
              min={1}
              step={1}
              value={daysInput}
              onChange={(e) => setDaysInput(e.target.value)}
              className="mt-4 w-full rounded-xl border border-border px-3 py-2 text-sm"
              placeholder="e.g. 12"
            />
            {daysError ? <p className="mt-2 text-sm text-rose-600">{daysError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditDaysOpen(false)}
                className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveDaysPostpartum}
                disabled={daysSaving}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {daysSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </motion.div>
          <button type="button" className="absolute inset-0 -z-10" onClick={() => setEditDaysOpen(false)} aria-label="Close" />
        </div>
      ) : null}
    </div>
  )
}

export function PostpartumRecoveryPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Recovery" subtitle="Daily milestones and care recommendations." />
      <TableCard
        title="Recovery Checklist"
        columns={['Task', 'Status']}
        rows={[
          ['Hydration target completed', <StatusBadge key="r1" level="success" text="Done" />],
          ['Breathing exercise', <StatusBadge key="r2" level="warning" text="Pending" />],
        ]}
      />
    </div>
  )
}

export function PostpartumAlertsPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Danger Symptoms Alerts" subtitle="Track urgent postpartum alerts." />
      <TableCard
        title="Alerts"
        columns={['Symptom', 'Priority', 'Action']}
        rows={[
          ['Sustained fever', <StatusBadge key="a1" level="danger" text="Critical" />, 'Escalate to doctor'],
          ['Low mood trend', <StatusBadge key="a2" level="warning" text="Moderate" />, 'Schedule follow-up'],
        ]}
      />
    </div>
  )
}

export function PostpartumSupportPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Doctor Support" subtitle="Connect with your doctor and nursing team." />
      <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
        <p className="text-sm text-slate-600">Support slots available today: 4</p>
        <button className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Book Support Call</button>
      </div>
    </div>
  )
}
