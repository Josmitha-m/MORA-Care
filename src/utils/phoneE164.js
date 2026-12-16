/**
 * Accept only Indian mobile input formats:
 * - 10 digits: 9043710638 -> +919043710638
 * - +91 format: +919043710638
 */
export function normalizePhoneForApi(raw) {
  const s = String(raw ?? '').trim().replace(/\s+/g, '').replace(/-/g, '')
  if (!s) return ''

  if (s.startsWith('+')) {
    const normalized = `+${s.slice(1).replace(/\D/g, '')}`
    return /^\+91[6-9]\d{9}$/.test(normalized) ? normalized : ''
  }

  const digits = s.replace(/\D/g, '')
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`
  return ''
}
