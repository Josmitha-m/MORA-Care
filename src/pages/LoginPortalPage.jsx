import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Modal from '../components/ui/Modal'
import { authService } from '../services/authService'
import { useAuth } from '../context/AuthContext'
import { formatApiError } from '../utils/formatApiError'
import { normalizePhoneForApi } from '../utils/phoneE164'

const roles = ['Patient', 'Doctor', 'Postpartum', 'Admin', 'PHC Worker']
const authModes = ['Sign In', 'Sign Up']
const roleValueMap = { Patient: 'patient', Doctor: 'doctor', Postpartum: 'postpartum', Admin: 'admin', 'PHC Worker': 'phc' }

function LoginPortalPage() {
  const navigate = useNavigate()
  const { login, signup, user } = useAuth()
  const [authMode, setAuthMode] = useState(authModes[0])
  const [activeRole, setActiveRole] = useState(roles[0])
  const [toast, setToast] = useState(null)
  const [signInPhone, setSignInPhone] = useState('')
  const [signInPassword, setSignInPassword] = useState('')
  const [showSignInPassword, setShowSignInPassword] = useState(false)
  const [signupPhone, setSignupPhone] = useState('')
  const [signupOtp, setSignupOtp] = useState('')
  const [signupOtpSent, setSignupOtpSent] = useState(false)
  const [signupVerificationToken, setSignupVerificationToken] = useState('')
  const [signupCooldown, setSignupCooldown] = useState(0)
  const [fullName, setFullName] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [showSignupPassword, setShowSignupPassword] = useState(false)
  const [showSignupConfirmPassword, setShowSignupConfirmPassword] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotPhone, setForgotPhone] = useState('')
  const [forgotOtp, setForgotOtp] = useState('')
  const [forgotOtpSent, setForgotOtpSent] = useState(false)
  const [forgotCooldown, setForgotCooldown] = useState(0)
  const [forgotPassword, setForgotPassword] = useState('')
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('')
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState(false)
  const [loadingAction, setLoadingAction] = useState('')

  const resolveRoleRoute = (role) =>
    ({ patient: '/dashboard/patient', doctor: '/dashboard/doctor', admin: '/dashboard/admin', postpartum: '/dashboard/postpartum', phc: '/dashboard/phc' }[role] || '/dashboard/patient')

  const openToast = (type, text, duration = 2600) => {
    setToast({ type, text })
    window.clearTimeout(window.__moraToastTimer)
    window.__moraToastTimer = window.setTimeout(() => setToast(null), duration)
  }
  const withLoading = async (key, fn) => {
    setLoadingAction(key)
    try {
      await fn()
    } catch (err) {
      openToast('error', formatApiError(err, 'Request failed'), 5200)
    } finally {
      setLoadingAction('')
    }
  }

  const passwordStrength = useMemo(() => {
    let score = 0
    if (signupPassword.length >= 8) score += 1
    if (/[A-Z]/.test(signupPassword)) score += 1
    if (/[0-9]/.test(signupPassword)) score += 1
    if (/[^A-Za-z0-9]/.test(signupPassword)) score += 1
    return score
  }, [signupPassword])
  const passwordStrengthMeta = ['Weak', 'Fair', 'Good', 'Strong', 'Excellent'][passwordStrength]
  const isSignInValid = signInPhone.trim() && signInPassword.trim().length >= 1
  const passwordMismatch = signupConfirmPassword && signupPassword !== signupConfirmPassword
  const forgotMismatch = forgotConfirmPassword && forgotPassword !== forgotConfirmPassword
  const isCreateAccountValid =
    Boolean(signupVerificationToken) &&
    fullName.trim().length >= 2 &&
    signupPassword.trim().length >= 8 &&
    signupPassword === signupConfirmPassword &&
    acceptedTerms

  useEffect(() => {
    if (signupCooldown <= 0) return undefined
    const t = window.setInterval(() => setSignupCooldown((p) => Math.max(0, p - 1)), 1000)
    return () => window.clearInterval(t)
  }, [signupCooldown])
  useEffect(() => {
    if (forgotCooldown <= 0) return undefined
    const t = window.setInterval(() => setForgotCooldown((p) => Math.max(0, p - 1)), 1000)
    return () => window.clearInterval(t)
  }, [forgotCooldown])
  useEffect(() => {
    if (user?.role && !user?.is_guest) navigate(resolveRoleRoute(user.role), { replace: true })
  }, [user, navigate])

  const handleSignIn = () =>
    withLoading('signin', async () => {
      const phone = normalizePhoneForApi(signInPhone)
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
        openToast('error', 'Enter valid mobile number', 4000)
        return
      }
      const loggedUser = await login({
        phone: phone,
        password: signInPassword,
        role: roleValueMap[activeRole],
      })
      openToast('success', 'Welcome back')
      navigate(resolveRoleRoute(loggedUser?.role || roleValueMap[activeRole]), { replace: true })
    })

  const handleSendSignupOtp = () =>
    withLoading('sendSignupOtp', async () => {
      const phone = normalizePhoneForApi(signupPhone)
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
        openToast('error', 'Enter valid mobile number', 4000)
        return
      }
      await authService.sendOtp(phone, 'signup')
      setSignupOtpSent(true)
      setSignupVerificationToken('')
      setSignupCooldown(30)
      openToast('success', 'OTP sent')
    })

  const handleVerifySignupOtp = () =>
    withLoading('verifySignupOtp', async () => {
      const phone = normalizePhoneForApi(signupPhone)
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
        openToast('error', 'Enter valid mobile number', 4000)
        return
      }
      const data = await authService.verifyOtp(phone, signupOtp, 'signup')
      setSignupVerificationToken(data.verification_token || '')
      openToast('success', 'Phone verified')
    })

  const handleCreateAccount = () =>
    withLoading('createAccount', async () => {
      const loggedUser = await signup({
        verification_token: signupVerificationToken,
        full_name: fullName.trim(),
        password: signupPassword,
        confirm_password: signupConfirmPassword,
        role: roleValueMap[activeRole],
      })
      openToast('success', 'Account ready')
      navigate(resolveRoleRoute(loggedUser?.role || roleValueMap[activeRole]), { replace: true })
    })

  const handleSendForgotOtp = () =>
    withLoading('sendForgotOtp', async () => {
      const phone = normalizePhoneForApi(forgotPhone)
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
        openToast('error', 'Enter valid mobile number', 4000)
        return
      }
      await authService.forgotPassword(phone)
      setForgotOtpSent(true)
      setForgotCooldown(30)
      openToast('success', 'OTP sent')
    })

  const handleResetPassword = () =>
    withLoading('resetPassword', async () => {
      const phone = normalizePhoneForApi(forgotPhone)
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
        openToast('error', 'Enter valid mobile number', 4000)
        return
      }
      await authService.resetPassword({
        phone_number: phone,
        otp: forgotOtp,
        new_password: forgotPassword,
        confirm_password: forgotConfirmPassword,
      })
      openToast('success', 'Password updated')
      closeForgot()
    })

  const closeForgot = () => {
    setForgotOpen(false)
    setForgotPhone('')
    setForgotOtp('')
    setForgotOtpSent(false)
    setForgotPassword('')
    setForgotConfirmPassword('')
  }

  const fieldClassName =
    'w-full rounded-xl border border-white/90 bg-white/95 px-4 py-3.5 text-slate-900 shadow-md shadow-sky-100/40 outline-none backdrop-blur focus:border-sky-300 focus:ring-2 focus:ring-rose-100/90'
  const submitBtnClassName =
    'w-full rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition enabled:hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50'
  const secondaryBtnClassName =
    'rounded-xl border border-white/90 bg-white/95 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-md transition enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-50'
  const eyeButtonClassName = 'absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100'
  const roleTagClass = (role) =>
    `rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
      activeRole === role
        ? 'bg-gradient-to-r from-sky-600 to-rose-500 text-white shadow-md'
        : 'border border-white/80 bg-white/70 text-slate-700 hover:bg-white/90'
    }`
  const modeTagClass = (mode) =>
    `w-1/2 rounded-full px-3 py-2.5 text-sm font-semibold transition ${
      authMode === mode ? 'bg-white text-slate-900 shadow-md' : 'text-slate-600 hover:text-slate-900'
    }`

  const LoadingLabel = ({ text }) => (
    <span className="inline-flex items-center justify-center gap-2">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      {text}
    </span>
  )

  return (
    <section className="relative min-h-[78vh] overflow-hidden section-padding">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-sky-100/90 via-white to-rose-100/85" aria-hidden />
      <div className="pointer-events-none absolute -left-24 top-20 h-72 w-72 rounded-full bg-sky-200/50 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-80 w-80 rounded-full bg-rose-200/45 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-white/60 blur-2xl" aria-hidden />

      <div className="container-base relative z-10 mx-auto flex max-w-2xl flex-col items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card w-full border border-white/70 bg-white/75 p-8 shadow-xl shadow-slate-900/10 backdrop-blur-xl md:p-10"
        >
          <div className="text-center">
            <p className="text-sm font-medium text-sky-700/90">Secure Access</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">MORA Care</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">Sign in or create an account. Choose your portal role below.</p>
          </div>

          <div className="mx-auto mt-6 max-w-md rounded-full border border-white/80 bg-white/55 p-1 shadow-inner backdrop-blur-md">
            <div className="flex">
              {authModes.map((mode) => (
                <button key={mode} type="button" onClick={() => setAuthMode(mode)} className={modeTagClass(mode)}>
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {roles.map((role) => (
              <button key={role} type="button" onClick={() => setActiveRole(role)} className={roleTagClass(role)}>
                {role}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {authMode === 'Sign In' ? (
              <motion.form
                key="signin"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mx-auto mt-8 w-full max-w-md space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (isSignInValid) handleSignIn()
                }}
              >
                <input value={signInPhone} onChange={(e) => setSignInPhone(e.target.value)} className={fieldClassName} placeholder="Enter mobile number" autoComplete="tel" />
                <div className="relative">
                  <input
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    type={showSignInPassword ? 'text' : 'password'}
                    className={fieldClassName}
                    placeholder="Password"
                    autoComplete="current-password"
                  />
                  <button type="button" onClick={() => setShowSignInPassword((p) => !p)} className={eyeButtonClassName} aria-label="Toggle password">
                    {showSignInPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <div className="text-right text-sm">
                  <button type="button" onClick={() => setForgotOpen(true)} className="text-sky-700 hover:underline">
                    Forgot password?
                  </button>
                </div>
                <button type="submit" disabled={!isSignInValid || loadingAction === 'signin'} className={submitBtnClassName}>
                  {loadingAction === 'signin' ? <LoadingLabel text="Signing in" /> : 'Sign In'}
                </button>
              </motion.form>
            ) : (
              <motion.form
                key="signup"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mx-auto mt-8 w-full max-w-md space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (isCreateAccountValid && !passwordMismatch) handleCreateAccount()
                }}
              >
                <input value={signupPhone} onChange={(e) => setSignupPhone(e.target.value)} className={fieldClassName} placeholder="Enter mobile number" autoComplete="tel" />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                  <button
                    type="button"
                    onClick={handleSendSignupOtp}
                    disabled={!signupPhone.trim() || signupCooldown > 0 || loadingAction === 'sendSignupOtp'}
                    className={`${secondaryBtnClassName} shrink-0`}
                  >
                    {loadingAction === 'sendSignupOtp' ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
                        Sending
                      </span>
                    ) : signupCooldown > 0 ? (
                      `Resend in ${signupCooldown}s`
                    ) : (
                      'Send OTP'
                    )}
                  </button>
                  <input value={signupOtp} onChange={(e) => setSignupOtp(e.target.value)} className={fieldClassName} placeholder="OTP" inputMode="numeric" />
                  <button
                    type="button"
                    onClick={handleVerifySignupOtp}
                    disabled={!signupOtpSent || signupOtp.trim().length < 4 || loadingAction === 'verifySignupOtp' || Boolean(signupVerificationToken)}
                    className={secondaryBtnClassName}
                  >
                    {signupVerificationToken ? 'Verified' : loadingAction === 'verifySignupOtp' ? 'Verifying…' : 'Verify OTP'}
                  </button>
                </div>
                {signupVerificationToken ? <p className="text-center text-xs font-medium text-emerald-700">Phone verified — complete your profile below.</p> : null}

                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={fieldClassName} placeholder="Full name" autoComplete="name" />
                <div className="relative">
                  <input
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    type={showSignupPassword ? 'text' : 'password'}
                    className={fieldClassName}
                    placeholder="Password (min 8 characters)"
                    autoComplete="new-password"
                  />
                  <button type="button" onClick={() => setShowSignupPassword((p) => !p)} className={eyeButtonClassName} aria-label="Toggle password">
                    {showSignupPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100/90">
                  <div
                    className={`h-full rounded-full transition-all ${
                      passwordStrength <= 1 ? 'bg-rose-400' : passwordStrength === 2 ? 'bg-amber-400' : passwordStrength === 3 ? 'bg-sky-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.max(passwordStrength, 1) * 25}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">Strength: {passwordStrengthMeta}</p>
                <div className="relative">
                  <input
                    value={signupConfirmPassword}
                    onChange={(e) => setSignupConfirmPassword(e.target.value)}
                    type={showSignupConfirmPassword ? 'text' : 'password'}
                    className={fieldClassName}
                    placeholder="Confirm password"
                    autoComplete="new-password"
                  />
                  <button type="button" onClick={() => setShowSignupConfirmPassword((p) => !p)} className={eyeButtonClassName} aria-label="Toggle password">
                    {showSignupConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {passwordMismatch ? <p className="text-xs text-rose-600">Passwords do not match.</p> : null}
                <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} className="mt-1 rounded border-slate-300 text-sky-600" />
                  I accept the terms and privacy policy.
                </label>
                <button type="submit" disabled={!isCreateAccountValid || passwordMismatch || loadingAction === 'createAccount'} className={submitBtnClassName}>
                  {loadingAction === 'createAccount' ? <LoadingLabel text="Creating account" /> : 'Create account'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      <Modal open={forgotOpen} title="Reset password" onClose={closeForgot}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!forgotMismatch && forgotPassword.length >= 8 && forgotOtp.trim().length >= 4) handleResetPassword()
          }}
        >
          <input value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value)} className={fieldClassName} placeholder="Enter mobile number" />
          <button type="button" onClick={handleSendForgotOtp} disabled={!forgotPhone.trim() || forgotCooldown > 0 || loadingAction === 'sendForgotOtp'} className={secondaryBtnClassName}>
            {forgotCooldown > 0 ? `Resend in ${forgotCooldown}s` : forgotOtpSent ? 'Resend OTP' : 'Send OTP'}
          </button>
          <input value={forgotOtp} onChange={(e) => setForgotOtp(e.target.value)} className={fieldClassName} placeholder="OTP" />
          <div className="relative">
            <input
              value={forgotPassword}
              onChange={(e) => setForgotPassword(e.target.value)}
              type={showForgotPassword ? 'text' : 'password'}
              className={fieldClassName}
              placeholder="New password"
            />
            <button type="button" onClick={() => setShowForgotPassword((p) => !p)} className={eyeButtonClassName}>
              {showForgotPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <div className="relative">
            <input
              value={forgotConfirmPassword}
              onChange={(e) => setForgotConfirmPassword(e.target.value)}
              type={showForgotConfirmPassword ? 'text' : 'password'}
              className={fieldClassName}
              placeholder="Confirm new password"
            />
            <button type="button" onClick={() => setShowForgotConfirmPassword((p) => !p)} className={eyeButtonClassName}>
              {showForgotConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {forgotMismatch ? <p className="text-xs text-rose-600">Passwords do not match.</p> : null}
          <button type="submit" disabled={forgotMismatch || forgotPassword.length < 8 || loadingAction === 'resetPassword'} className={submitBtnClassName}>
            {loadingAction === 'resetPassword' ? <LoadingLabel text="Updating" /> : 'Reset password'}
          </button>
        </form>
      </Modal>

      <AnimatePresence>
        {toast ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className={`fixed bottom-5 right-5 z-[80] flex max-w-sm items-center gap-2 rounded-xl border px-4 py-3 text-sm shadow-lg backdrop-blur-xl ${
              toast.type === 'success' ? 'border-emerald-200 bg-emerald-50/95 text-emerald-800' : 'border-rose-200 bg-rose-50/95 text-rose-800'
            }`}
          >
            {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            {toast.text}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  )
}

export default LoginPortalPage
