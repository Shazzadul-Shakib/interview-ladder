import Link from "next/link";

export function ComingSoon({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="max-w-prose space-y-4">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="text-muted">{children}</p>
      <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Back to the home page
      </Link>
    </section>
  );
}
