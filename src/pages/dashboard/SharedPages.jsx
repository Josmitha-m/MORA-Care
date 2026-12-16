import { useEffect, useState } from 'react'
import { useApi } from '../../hooks/useApi'
import { authService } from '../../services/authService'
import { useAuth } from '../../context/AuthContext'
import DashboardHeading from '../../components/dashboard/DashboardHeading'
import StatusBadge from '../../components/dashboard/StatusBadge'
import AppLogo from '../../components/AppLogo'
import { patientService } from '../../services/patientService'
import { postpartumService } from '../../services/postpartumService'
import { formatApiError } from '../../utils/formatApiError'
import { getLocal, saveLocal } from '../../utils/offlineStorage'

export function SettingsPage({ role }) {
  if (role !== 'Patient') {
    const settingsByRole = {
      Patient: ['Profile', 'Emergency Contacts', 'Notification Preferences'],
      Doctor: ['Profile', 'Consultation Timings', 'Notification Preferences'],
      Postpartum: ['Profile', 'Recovery Notifications', 'Support Preferences'],
      Admin: ['Hospital Details', 'Subscription Settings', 'Staff Permissions'],
      'PHC Worker': ['Assigned Villages', 'Work Hours', 'Escalation Preferences'],
    }
    const items = settingsByRole[role] || ['General Preferences']
    return (
      <div>
        <DashboardHeading title={`${role} Settings`} subtitle="Manage preferences, notifications, and profile details." />
        <div className="card-base p-5">
          <div className="grid gap-3 md:grid-cols-2">
            {items.map((item) => (
              <div key={item} className="rounded-xl border border-slate-100 p-4">
                <p className="text-sm font-semibold text-slate-900">{item}</p>
                <p className="mt-1 text-xs text-slate-500">Configured with existing settings module.</p>
                <button className="btn-secondary mt-3 !px-3 !py-1.5 !text-xs">Edit</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const settingsApi = useApi(patientService.getSettings, [])
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [offlineMode, setOfflineMode] = useState(!navigator.onLine)
  const [form, setForm] = useState({
    reminders: true,
    sos_confirmation: true,
    appointment_alerts: true,
    current_password: '',
    new_password: '',
    confirm_password: '',
  })

  useEffect(() => {
    if (!settingsApi.data) return
    setForm({
      reminders: settingsApi.data.notifications?.reminders ?? true,
      sos_confirmation: settingsApi.data.notifications?.sos_confirmation ?? true,
      appointment_alerts: settingsApi.data.notifications?.appointment_alerts ?? true,
      current_password: '',
      new_password: '',
      confirm_password: '',
    })
  }, [settingsApi.data])

  useEffect(() => {
    const networkHandler = (event) => {
      if (typeof event?.detail?.offline === 'boolean') setOfflineMode(event.detail.offline)
    }
    window.addEventListener('moracare:network', networkHandler)
    return () => window.removeEventListener('moracare:network', networkHandler)
  }, [])

  const saveNotificationPreferences = async () => {
    try {
      setSavingPrefs(true)
      if (!offlineMode) {
        await patientService.updateSettings({
          notifications: {
            reminders: form.reminders,
            sos_confirmation: form.sos_confirmation,
            appointment_alerts: form.appointment_alerts,
          },
        })
      }
      saveLocal('moracare_settings_prefs', {
        reminders: form.reminders,
        sos_confirmation: form.sos_confirmation,
        appointment_alerts: form.appointment_alerts,
      })
      setMessage('Notification preferences updated')
    } catch (error) {
      saveLocal('moracare_settings_prefs', {
        reminders: form.reminders,
        sos_confirmation: form.sos_confirmation,
        appointment_alerts: form.appointment_alerts,
      })
      setMessage(formatApiError(error, 'Unable to save settings'))
    } finally {
      setSavingPrefs(false)
    }
  }

  const updatePassword = async () => {
    try {
      setSavingPassword(true)
      if (!form.current_password || !form.new_password || !form.confirm_password) {
        setMessage('All password fields are required')
        return
      }
      if (form.new_password.length < 8) {
        setMessage('New password must be at least 8 characters')
        return
      }
      if (form.new_password !== form.confirm_password) {
        setMessage('Password confirmation does not match')
        return
      }
      if (!offlineMode) {
        await patientService.changePassword({
          current_password: form.current_password,
          new_password: form.new_password,
          confirm_password: form.confirm_password,
        })
      }
      setForm((prev) => ({ ...prev, current_password: '', new_password: '', confirm_password: '' }))
      setMessage('Password updated successfully')
    } catch (error) {
      setMessage(formatApiError(error, 'Unable to update password'))
    } finally {
      setSavingPassword(false)
    }
  }

  useEffect(() => {
    if (settingsApi.data) return
    const cached = getLocal('moracare_settings_prefs', null)
    if (cached) {
      setForm((prev) => ({ ...prev, ...cached }))
      setOfflineMode(true)
    }
  }, [settingsApi.data])

  return (
    <div className="space-y-4">
      <DashboardHeading title="Patient Settings" subtitle="Manage notifications and security." />
      {offlineMode ? <p className="text-xs text-slate-500">Offline mode</p> : null}
      {settingsApi.loading ? <div className="card-base p-4 text-sm text-slate-500">Loading settings...</div> : null}
      {message ? <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700">{message}</div> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-white/40 bg-white/35 p-5 shadow-soft backdrop-blur-xl">
          <p className="text-sm font-semibold text-slate-900">Notification Preferences</p>
          <div className="mt-3 space-y-2 text-sm text-slate-700">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.reminders} onChange={(e) => setForm((p) => ({ ...p, reminders: e.target.checked }))} /> Reminder Notifications</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.sos_confirmation} onChange={(e) => setForm((p) => ({ ...p, sos_confirmation: e.target.checked }))} /> SOS Confirmation</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.appointment_alerts} onChange={(e) => setForm((p) => ({ ...p, appointment_alerts: e.target.checked }))} /> Appointment Alerts</label>
          </div>
          <button type="button" onClick={saveNotificationPreferences} disabled={savingPrefs} className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </section>

        <section className="rounded-2xl border border-white/40 bg-white/35 p-5 shadow-soft backdrop-blur-xl">
          <p className="text-sm font-semibold text-slate-900">Security</p>
          <div className="mt-3 space-y-2">
            <input type="password" value={form.current_password} onChange={(e) => setForm((p) => ({ ...p, current_password: e.target.value }))} placeholder="Current Password" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
            <input type="password" value={form.new_password} onChange={(e) => setForm((p) => ({ ...p, new_password: e.target.value }))} placeholder="New Password" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
            <input type="password" value={form.confirm_password} onChange={(e) => setForm((p) => ({ ...p, confirm_password: e.target.value }))} placeholder="Confirm New Password" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
          </div>
          <button type="button" onClick={updatePassword} disabled={savingPassword} className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </section>
      </div>
    </div>
  )
}

export function ProfilePage({ role }) {
  const { user } = useAuth()
  const meApi = useApi(authService.me, [])
  const postpartumProfileApi = useApi(
    () => (role === 'Postpartum' ? postpartumService.getProfile() : Promise.resolve(null)),
    [role]
  )
  const [editForm, setEditForm] = useState({ phone: '', email: '' })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')
  const me = meApi.data

  useEffect(() => {
    if (role !== 'Postpartum' || !postpartumProfileApi.data) return
    setEditForm({
      phone: postpartumProfileApi.data.phone || '',
      email: postpartumProfileApi.data.email || '',
    })
  }, [role, postpartumProfileApi.data])

  const savePostpartumProfile = async () => {
    try {
      setSaving(true)
      await postpartumService.updateProfile(editForm)
      await Promise.all([postpartumProfileApi.execute(), meApi.execute()])
      setToast('Profile updated successfully')
    } catch (error) {
      setToast(formatApiError(error, 'Unable to update profile'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <DashboardHeading title={`${role} Profile`} subtitle="Identity, activity, and quick role insights." />
      <div className="card-base p-5">
        <div className="flex flex-wrap items-center gap-4">
          <AppLogo size="lg" className="rounded-full" />
          <div>
            <p className="text-lg font-semibold text-slate-900">{me?.full_name || user?.full_name || `MORA ${role}`}</p>
            <p className="text-sm text-slate-500">{me?.phone_number || 'N/A'}</p>
          </div>
          <StatusBadge level="info" text={role} />
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3 text-sm">Unique ID: {me?.unique_id || user?.unique_id || 'Pending'}</div>
          <div className="rounded-xl bg-slate-50 p-3 text-sm">Role: {me?.role || role}</div>
          <div className="rounded-xl bg-slate-50 p-3 text-sm">Join date: {me?.created_at ? new Date(me.created_at).toLocaleDateString() : 'N/A'}</div>
        </div>
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
          Email: {role === 'Postpartum' ? (postpartumProfileApi.data?.email || me?.email || 'Not provided') : (me?.email || 'Not provided')}
        </div>
        {role === 'Postpartum' ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold text-slate-900">Edit Contact</p>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              <input
                value={editForm.phone}
                onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Phone"
                className="rounded-xl border border-border px-3 py-2 text-sm"
              />
              <input
                value={editForm.email}
                onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email"
                className="rounded-xl border border-border px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-3 text-sm text-slate-600">Linked doctor: {postpartumProfileApi.data?.linked_doctor || '--'}</div>
            <button
              type="button"
              onClick={savePostpartumProfile}
              disabled={saving}
              className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
            {toast ? <p className="mt-2 text-sm text-slate-700">{toast}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
