"use client";

export default function Error({ retry }: { error: globalThis.Error; retry: () => void }) {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <button type="button" onClick={retry} className="btn btn-primary">
        Try again
      </button>
    </section>
  );
}
