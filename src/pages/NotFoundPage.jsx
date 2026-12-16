import { Link } from 'react-router-dom'

function NotFoundPage() {
  return (
    <section className="section-padding">
      <div className="container-base text-center">
        <div className="mx-auto max-w-xl rounded-3xl border border-border bg-white p-10 shadow-soft">
          <p className="text-sm font-semibold text-primary">404 Error</p>
          <h1 className="mt-2 text-4xl font-extrabold text-slate-900">Page Not Found</h1>
          <p className="mt-4 text-slate-600">The page you are looking for does not exist or may have moved.</p>
          <Link to="/" className="mt-7 inline-flex rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:scale-105">
            Return Home
          </Link>
        </div>
      </div>
    </section>
  )
}

export default NotFoundPage
