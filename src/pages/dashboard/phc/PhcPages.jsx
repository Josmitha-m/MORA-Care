import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartCard from '../../../components/dashboard/ChartCard'
import DashboardHeading from '../../../components/dashboard/DashboardHeading'
import FilterBar from '../../../components/forms/FilterBar'
import GlassStatCard from '../../../components/dashboard/GlassStatCard'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import TableCard from '../../../components/dashboard/TableCard'
import { alertFeed, patientRows, trendData } from '../../../data/dashboardData'

export function PhcDashboardPage() {
  const stats = [
    { title: 'Assigned Mothers', value: '84' },
    { title: 'High Risk Cases', value: '9' },
    { title: 'Visits Today', value: '14' },
    { title: 'Pending Follow-ups', value: '11' },
  ]

  return (
    <div className="space-y-5">
      <DashboardHeading title="PHC Worker Dashboard" subtitle="Village-level maternal care operations in one workspace." />
      <FilterBar
        searchPlaceholder="Search village mothers"
        filters={[{ label: 'Village', options: ['Nandgaon', 'Venkatpur', 'Rampally'] }]}
        chips={['High Risk', 'Visit Today']}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <GlassStatCard key={s.title} {...s} />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <TableCard title="Village Mothers List" columns={['ID', 'Name', 'Week', 'Risk']} rows={patientRows.map((p) => [p.id, p.name, p.week, p.risk])} />
        <ChartCard title="Visit Schedule">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="visits" fill="#60A5FA" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <TableCard
          title="Alert Feed"
          columns={['Alert', 'Level', 'Time']}
          rows={alertFeed.map((a) => [a.title, <StatusBadge key={a.id} level={a.level} text={a.level} />, a.time])}
        />
        <ChartCard title="Quick Notes">
          <textarea className="h-56 w-full rounded-xl border border-border p-3 text-sm outline-none" placeholder="Field visit notes..." />
        </ChartCard>
      </div>
    </div>
  )
}

export function PhcMothersPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Mothers" subtitle="Assigned maternal cases with follow-up status." />
      <TableCard
        title="Mother Registry"
        columns={['Name', 'Village', 'Risk', 'Next Visit']}
        rows={[
          ['Priya', 'Nandgaon', 'Low', 'Tomorrow'],
          ['Kavya', 'Venkatpur', 'Moderate', 'Today'],
          ['Meena', 'Rampally', 'High', 'Today'],
        ]}
      />
    </div>
  )
}

export function PhcAlertsPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Alerts" subtitle="Case alerts from village health records." />
      <TableCard title="Open Alerts" columns={['Case', 'Priority', 'Action']} rows={[['Meena BP warning', 'Critical', 'Escalate'], ['Kavya missed check-in', 'Moderate', 'Call']]} />
    </div>
  )
}

export function PhcVisitsPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Visits" subtitle="Calendar and task cards for daily field visits." />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
          <p className="font-semibold text-slate-900">Today Tasks</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li>Home visit - Priya - 10:00 AM</li>
            <li>Check vitals - Meena - 12:30 PM</li>
            <li>Follow-up call - Kavya - 4:00 PM</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
          <p className="font-semibold text-slate-900">Calendar Snapshot</p>
          <p className="mt-3 text-sm text-slate-600">12 scheduled visits this week.</p>
        </div>
      </div>
    </div>
  )
}

export function PhcReportsPage() {
  return (
    <div className="space-y-4">
      <DashboardHeading title="Reports" subtitle="Village-level summary reports." />
      <TableCard title="Village Reports" columns={['Village', 'Mothers', 'High Risk', 'Export']} rows={[['Nandgaon', '24', '2', 'PDF'], ['Venkatpur', '19', '3', 'PDF']]} />
    </div>
  )
}
