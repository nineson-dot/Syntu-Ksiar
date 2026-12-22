import { Link } from 'react-router-dom'
import { ArrowLeft, Sprout } from 'lucide-react'

function PolicyPage({
  title,
  description,
  lastUpdated,
  children,
}) {
  return (
    <main className="min-h-screen bg-cream text-primary-green">

      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-10">

        {/* Back to shop */}

        <Link
          to="/shop"
          className="inline-flex items-center gap-2 text-sm font-medium hover:underline mb-6"
        >
          <ArrowLeft size={18} />
          Back to Shop
        </Link>

        {/* Page header */}

        <div className="border-b border-primary-green/20 pb-6 mb-8">

          <div className="flex items-center gap-2 mb-4">

            <Sprout size={25} />

            <span className="font-semibold">
              Syntu Ksiar
            </span>

          </div>

          <h1 className="text-3xl sm:text-4xl font-bold mb-3">
            {title}
          </h1>

          {description && (
            <p className="text-primary-green/70 leading-relaxed">
              {description}
            </p>
          )}

          {lastUpdated && (
            <p className="text-sm text-primary-green/60 mt-4">
              Last updated: {lastUpdated}
            </p>
          )}

        </div>

        {/* Policy content */}

        <article className="rounded-2xl border border-primary-green/15 bg-white/50 p-5 sm:p-8 space-y-8">

          {children}

        </article>

      </div>

    </main>
  )
}

export default PolicyPage