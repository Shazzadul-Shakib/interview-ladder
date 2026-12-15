import { SITE_URL } from "@/lib/site";

/** Structured data for search engines. "<" is escaped so content cannot close the tag. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll("<", "\\u003c"),
      }}
    />
  );
}

/** The trail from Learn down to the current page. */
export function Breadcrumbs({ trail }: { trail: [name: string, path: string][] }) {
  return (
    <JsonLd
      data={{
        "@type": "BreadcrumbList",
        itemListElement: trail.map(([name, path], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: `${SITE_URL}${path}`,
        })),
      }}
    />
  );
}
