export function saveLocal(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // ignore storage errors
  }
}

export function getLocal(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function removeLocal(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // ignore storage errors
  }
}
