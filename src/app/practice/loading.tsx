// Mirrors the practice page section by section, so nothing jumps when the data arrives.
const bar = "rounded-full bg-border";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-8 motion-safe:animate-pulse">
      {/* Header */}
      <div className="space-y-3">
        <div className={`h-9 w-48 ${bar}`} />
        <div className={`h-5 w-56 ${bar}`} />
      </div>

      {/* Mock interview builder */}
      <div className="card space-y-4">
        <div className={`h-6 w-40 ${bar}`} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-card bg-border" />
          ))}
        </div>
        <div className="h-11 w-36 rounded-full bg-border" />
      </div>

      {/* Your interviews */}
      <section className="space-y-3">
        <div className={`h-7 w-40 ${bar}`} />
        <ul className="rows">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-4 p-3">
              <div className={`h-5 w-12 ${bar}`} />
              <div className={`h-5 flex-1 ${bar}`} />
              <div className={`hidden h-4 w-32 sm:block ${bar}`} />
            </li>
          ))}
        </ul>
      </section>

      {/* Your badges */}
      <section className="space-y-3">
        <div className={`h-7 w-32 ${bar}`} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-card bg-border" />
          ))}
        </div>
      </section>

      {/* Quick practice */}
      <section className="space-y-4">
        <div className={`h-7 w-40 ${bar}`} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <li key={i} className="card space-y-2">
              <div className={`h-6 w-1/2 ${bar}`} />
              <div className={`h-4 w-full ${bar}`} />
              <div className={`h-4 w-2/3 ${bar}`} />
            </li>
          ))}
        </ul>
        <div className="card grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
          <div className="h-12 rounded-full bg-border" />
          <div className="h-12 rounded-full bg-border" />
          <div className="h-11 w-24 rounded-full bg-border" />
        </div>
      </section>
    </div>
  );
}
