function LoadingSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3" aria-label="Loading content">
      {[1, 2, 3].map((item) => (
        <div key={item} className="shimmer h-24 rounded-2xl" />
      ))}
    </div>
  )
}

export default LoadingSkeleton
