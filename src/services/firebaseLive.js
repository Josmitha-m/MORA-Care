import { onValue, ref } from 'firebase/database'
import { getFirebaseDb } from '../firebase'

const DEFAULT_PATH = (import.meta.env.VITE_FIREBASE_PATIENT_PATH || 'patient1').replace(/^\/+/, '')
const EMIT_INTERVAL_MS = 2000

function normalizeVitals(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  return {
    temperature: source.temperature ?? null,
    gyro_x: source.gyro_x ?? null,
    gyro_y: source.gyro_y ?? null,
    gyro_z: source.gyro_z ?? null,
    heartrate: source.heartrate ?? source.heart_rate ?? null,
    spo2: source.spo2 ?? null,
    motion: source.motion ?? null,
    sound: source.sound ?? null,
  }
}

export function subscribeToPatientVitals(callback, patientPath = DEFAULT_PATH) {
  const db = getFirebaseDb()
  if (!db) {
    callback?.(normalizeVitals(null))
    return () => {}
  }

  const cleanPath = String(patientPath || DEFAULT_PATH).replace(/^\/+/, '')
  if (!cleanPath) {
    callback?.(normalizeVitals(null))
    return () => {}
  }

  const nodeRef = ref(db, cleanPath)
  let latest = normalizeVitals(null)
  let lastEmitAt = 0
  let timerId = null

  const emit = () => {
    lastEmitAt = Date.now()
    callback?.(latest)
  }

  const unsubscribe = onValue(nodeRef, (snapshot) => {
    latest = normalizeVitals(snapshot.exists() ? snapshot.val() : null)
    const now = Date.now()
    const elapsed = now - lastEmitAt
    if (elapsed >= EMIT_INTERVAL_MS) {
      emit()
      return
    }
    if (timerId) window.clearTimeout(timerId)
    timerId = window.setTimeout(() => {
      timerId = null
      emit()
    }, EMIT_INTERVAL_MS - elapsed)
  })

  return () => {
    if (timerId) window.clearTimeout(timerId)
    unsubscribe()
  }
}
