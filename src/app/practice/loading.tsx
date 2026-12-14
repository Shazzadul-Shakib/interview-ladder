export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-9 w-2/3 rounded-full bg-border" />
      <div className="h-5 w-1/2 rounded-full bg-border" />
    </div>
  );
}
