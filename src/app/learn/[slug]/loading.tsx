export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-8 motion-safe:animate-pulse">
      <div className="space-y-3">
        <div className="h-5 w-24 rounded-full bg-border" />
        <div className="h-9 w-2/3 rounded-full bg-border" />
        <div className="h-5 w-1/2 rounded-full bg-border" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-card bg-border" />
        ))}
      </div>
      <div className="h-64 rounded-card bg-border" />
    </div>
  );
}
