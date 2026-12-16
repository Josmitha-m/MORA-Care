import { ref, onValue } from 'firebase/database'
import { getFirebaseDb } from '../firebase'

/**
 * Subscribe to a single Realtime Database path (e.g. "patient1").
 * @returns {() => void} unsubscribe
 */
export function subscribeRealtimePath(path, onData, onError) {
  const db = getFirebaseDb()
  if (!db) {
    onError?.(new Error('Firebase not configured'))
    return () => {}
  }
  const clean = String(path || '').replace(/^\/+/, '')
  if (!clean) {
    onError?.(new Error('Invalid Firebase path'))
    return () => {}
  }
  const r = ref(db, clean)
  return onValue(
    r,
    (snap) => {
      onData?.(snap.exists() ? snap.val() : null)
    },
    (err) => {
      onError?.(err)
    },
  )
}
