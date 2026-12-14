"use client";

export default function Error({ retry }: { error: globalThis.Error; retry: () => void }) {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <button type="button" onClick={retry} className="min-h-11 cursor-pointer rounded-full bg-accent px-6 font-bold text-accent-foreground">
        Try again
      </button>
    </section>
  );
}
