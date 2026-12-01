import { absoluteUrl } from "@/lib/site";
import { schemaIds } from "@/lib/seo";

export interface BreadcrumbSchemaItem {
  name: string;
  path: string;
}

/** Per-page BreadcrumbList. The root layout intentionally omits one so a
 * single trail never gets emitted for every URL on the site. */
export function BreadcrumbJsonLd({ items }: { items: BreadcrumbSchemaItem[] }) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export function TechArticleJsonLd({
  title,
  description,
  path,
  image,
  dateModified,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  dateModified?: string;
}) {
  const url = absoluteUrl(path);
  const imageUrl = image
    ? image.startsWith("http")
      ? image
      : absoluteUrl(image)
    : undefined;
  const schema = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: title,
    description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: imageUrl,
    dateModified,
    author: { "@id": schemaIds.person },
    publisher: { "@id": schemaIds.organization },
    inLanguage: "en",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
