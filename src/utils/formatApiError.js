/**
 * Human-readable message from axios / fetch errors.
 */
export function formatApiError(err, fallback = 'Something went wrong') {
  if (!err) return fallback
  if (!err.response) {
    if (err.code === 'ECONNABORTED') return 'Request timed out. Check your connection and try again.'
    if (err.message === 'Network Error') {
      return 'Offline mode'
    }
    return err.message || fallback
  }
  const status = err.response.status
  const data = err.response.data
  const detail = data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item === 'string' ? item : item?.msg || item?.message || JSON.stringify(item)))
      .filter(Boolean)
      .join(' ')
  }
  if (detail && typeof detail === 'object' && typeof detail.message === 'string') return detail.message
  if (typeof data?.message === 'string') return data.message
  if (status === 404) return 'API route not found. Is the backend up to date?'
  if (status === 429) return 'Too many requests. Please wait and try again.'
  if (status === 502) return typeof data?.detail === 'string' ? data.detail : 'SMS provider error. Check Twilio credentials and verified numbers for trial accounts.'
  return fallback
}
