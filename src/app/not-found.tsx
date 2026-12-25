import Link from "next/link";
import { LadderArt } from "@/components/ladder-art";

export default function NotFound() {
  return (
    <section className="flex flex-col items-center gap-5 py-8 text-center">
      <LadderArt className="w-64" />
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link prefetch={false} href="/learn" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Go to Learn
      </Link>
    </section>
  );
}
