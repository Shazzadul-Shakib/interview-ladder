import Link from "next/link";

export default function NotFound() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link href="/learn" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Go to Learn
      </Link>
    </section>
  );
}
