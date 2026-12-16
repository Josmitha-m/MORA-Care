import { useEffect, useRef, useState } from 'react'

function asNumber(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function wander(prev, base, step, min, max, decimals = 0) {
  const origin = base ?? prev
  if (origin == null) return null
  const mixed = prev == null ? origin : origin * 0.72 + prev * 0.28
  const next = mixed + (Math.random() - 0.5) * step
  const clamped = Math.min(max, Math.max(min, next))
  return decimals ? Number(clamped.toFixed(decimals)) : Math.round(clamped)
}

function readBase(snapshot) {
  const s = snapshot && typeof snapshot === 'object' ? snapshot : {}
  return {
    heart_rate: asNumber(s.heartrate ?? s.heart_rate),
    spo2: asNumber(s.spo2),
    gsr: asNumber(s.gsr),
    temperature: asNumber(s.temperature),
    motion: s.motion ?? null,
    sound: s.sound ?? null,
    accel: s.accel ?? null,
  }
}

function sampleFrom(prev, base) {
  const heart = wander(prev?.heart_rate, base.heart_rate, 4.2, 58, 150)
  const spo2 = wander(prev?.spo2, base.spo2, 1.4, 80, 100)
  const gsr = wander(prev?.gsr, base.gsr, 18, 80, 900)
  const temperature = wander(prev?.temperature, base.temperature, 0.18, 34.4, 38.6, 1)
  const hydration = wander(prev?.hydration, prev?.hydration ?? 52, 3.5, 28, 86)
  const medication = wander(prev?.medication, prev?.medication ?? 68, 2.8, 40, 96)
  const activity = wander(prev?.activity, prev?.activity ?? 47, 4.2, 18, 88)
  return {
    heart_rate: heart,
    spo2: spo2,
    gsr: gsr,
    temperature,
    motion: base.motion ?? prev?.motion ?? 'Normal',
    sound: base.sound ?? prev?.sound ?? 'Low',
    accel: base.accel ?? prev?.accel ?? null,
    hydration,
    medication,
    activity,
  }
}

function timeLabel(fromMs = Date.now()) {
  return new Date(fromMs).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function seedHistory(sample, count) {
  const rows = []
  for (let i = count; i >= 1; i -= 1) {
    const point = sampleFrom(sample, sample)
    const label = timeLabel(Date.now() - i * 1500)
    rows.push({ time: label, day: label, ...point })
  }
  return rows
}

export function useLiveVitalsTrend(snapshot, { enabled = true, intervalMs = 1500, maxPoints = 40 } = {}) {
  const [display, setDisplay] = useState(null)
  const [series, setSeries] = useState([])
  const snapshotRef = useRef(snapshot)
  const displayRef = useRef(null)
  const seededRef = useRef(false)
  snapshotRef.current = snapshot

  useEffect(() => {
    if (!enabled) return undefined

    const tick = () => {
      const current = snapshotRef.current
      if (!current || typeof current !== 'object') return
      const base = readBase(current)
      if (base.heart_rate == null && base.spo2 == null && base.gsr == null) return

      const next = sampleFrom(displayRef.current, base)
      displayRef.current = next
      setDisplay(next)

      const label = timeLabel(Date.now())
      const row = { time: label, day: label, ...next }
      setSeries((hist) => {
        if (!seededRef.current) {
          seededRef.current = true
          return [...seedHistory(next, Math.min(24, maxPoints - 1)), row].slice(-maxPoints)
        }
        return [...hist, row].slice(-maxPoints)
      })
    }

    tick()
    const id = window.setInterval(tick, intervalMs)
    return () => window.clearInterval(id)
  }, [enabled, intervalMs, maxPoints])

  return { display, series }
}
