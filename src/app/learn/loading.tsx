export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-8 motion-safe:animate-pulse">
      <div className="h-9 w-1/3 rounded-full bg-border" />
      <div className="h-11 max-w-md rounded-full bg-border" />
      <div className="h-64 rounded-card bg-border" />
    </div>
  );
}
