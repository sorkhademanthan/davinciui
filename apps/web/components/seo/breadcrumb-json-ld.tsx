import { absoluteUrl, siteConfig } from "@/lib/site";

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
  datePublished,
  dateModified,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  datePublished?: string;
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
    datePublished,
    dateModified,
    author: {
      "@type": "Person",
      name: siteConfig.author.name,
      url: absoluteUrl("/about"),
      sameAs: [siteConfig.author.twitter, siteConfig.author.github],
    },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/images/logo/logo-dark-180.png"),
      },
    },
    inLanguage: "en",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
