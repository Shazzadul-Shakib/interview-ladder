"use client";
import { LadderArt } from "@/components/ladder-art";

export default function Error({ retry }: { error: globalThis.Error; retry: () => void }) {
  return (
    <section className="flex flex-col items-center gap-5 py-8 text-center">
      <LadderArt className="w-64" />
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <button type="button" onClick={retry} className="btn btn-primary">
        Try again
      </button>
    </section>
  );
}
