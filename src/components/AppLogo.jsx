import appLogoImage from '../../image.png'

const sizeClasses = {
  sm: 'h-9 w-9',
  md: 'h-10 w-10',
  lg: 'h-16 w-16',
}

function AppLogo({ size = 'md', className = '' }) {
  const resolvedSize = sizeClasses[size] || sizeClasses.md
  return (
    <div
      className={`grid place-items-center overflow-hidden rounded-xl border border-white/20 bg-white/10 ${resolvedSize} ${className}`.trim()}
      style={{ backdropFilter: 'blur(8px)' }}
    >
      <img src={appLogoImage} alt="MORA Care logo" className="h-full w-full object-cover" loading="eager" decoding="async" />
    </div>
  )
}

export default AppLogo
