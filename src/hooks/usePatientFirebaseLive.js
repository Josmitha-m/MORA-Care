import { useEffect, useMemo, useState } from 'react'
import { isFirebaseConfigured } from '../firebase'
import { subscribeRealtimePath } from '../services/firebaseService'

const ONLINE_WINDOW_MS = 60_000

export function parseFirebaseTimestamp(raw) {
  if (raw == null || raw === '') return null
  let ms
  if (typeof raw === 'number') {
    ms = raw < 1e12 ? raw * 1000 : raw
  } else {
    const numeric = Number(raw)
    if (Number.isFinite(numeric) && String(raw).trim() !== '') {
      ms = numeric < 1e12 ? numeric * 1000 : numeric
    } else {
      ms = new Date(raw).getTime()
    }
  }
  if (!Number.isFinite(ms)) return null
  if (ms < Date.UTC(2018, 0, 1) || ms > Date.now() + 120_000) return Date.now()
  return ms
}

export function isFirebaseReadingRecent(snapshot) {
  const ms = parseFirebaseTimestamp(snapshot?.timestamp)
  if (ms == null) return false
  return Date.now() - ms < ONLINE_WINDOW_MS
}

/**
 * Live ESP32 readings from Firebase RTDB for the patient dashboard.
 * When env is not configured, status is "idle" and snapshot stays null.
 */
export function usePatientFirebaseLive(patientPath) {
  const path = useMemo(
    () => (patientPath || import.meta.env.VITE_FIREBASE_PATIENT_PATH || 'patient1').replace(/^\/+/, ''),
    [patientPath],
  )
  const configured = isFirebaseConfigured()
  const [status, setStatus] = useState(() => (configured ? 'loading' : 'idle'))
  const [snapshot, setSnapshot] = useState(null)

  useEffect(() => {
    if (!configured) {
      setStatus('idle')
      setSnapshot(null)
      return undefined
    }
    setStatus('loading')
    setSnapshot(null)
    const unsub = subscribeRealtimePath(
      path,
      (val) => {
        setSnapshot(val && typeof val === 'object' ? val : null)
        setStatus('live')
      },
      () => {
        setStatus('error')
      },
    )
    return () => {
      if (typeof unsub === 'function') unsub()
    }
  }, [configured, path])

  const online = configured && status === 'live' && isFirebaseReadingRecent(snapshot)

  return { configured, status, snapshot, online, path }
}
