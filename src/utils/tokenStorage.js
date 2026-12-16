const ACCESS_TOKEN_KEY = 'mora_access_token'
const REFRESH_TOKEN_KEY = 'mora_refresh_token'
const USER_KEY = 'mora_user'
const LEGACY_AUTH_KEYS = ['access_token', 'refresh_token', 'user', 'auth_user', 'auth_token']

export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  setAccessToken: (token) => localStorage.setItem(ACCESS_TOKEN_KEY, token),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  setRefreshToken: (token) => localStorage.setItem(REFRESH_TOKEN_KEY, token),
  getUser: () => {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  },
  setUser: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    sessionStorage.removeItem(ACCESS_TOKEN_KEY)
    sessionStorage.removeItem(REFRESH_TOKEN_KEY)
    sessionStorage.removeItem(USER_KEY)
    LEGACY_AUTH_KEYS.forEach((key) => localStorage.removeItem(key))
    LEGACY_AUTH_KEYS.forEach((key) => sessionStorage.removeItem(key))
  },
}
