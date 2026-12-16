import AppLogo from '../AppLogo'

function ProfileDropdown() {
  return (
    <button className="flex items-center gap-2 rounded-xl border border-white/40 bg-white/40 px-2.5 py-1.5 backdrop-blur-xl">
      <AppLogo size="sm" className="h-8 w-8 rounded-full" />
      <div className="hidden text-left md:block">
        <p className="text-xs font-semibold text-slate-800">MORA User</p>
        <p className="text-[11px] text-slate-500">Dashboard</p>
      </div>
    </button>
  )
}

export default ProfileDropdown
