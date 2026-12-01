import { absoluteUrl, siteConfig } from "@/lib/site"
import { schemaIds } from "@/lib/seo"

export function JsonLd() {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": schemaIds.organization,
    name: siteConfig.name,
    url: siteConfig.url,
    logo: absoluteUrl("/images/logo/logo-dark-180.png"),
    founder: { "@id": schemaIds.person },
    sameAs: [siteConfig.repository, siteConfig.author.twitter],
  }

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": schemaIds.webSite,
    name: siteConfig.name,
    alternateName: ["Da Vinci UI"],
    url: siteConfig.url,
    description: siteConfig.description,
    publisher: { "@id": schemaIds.organization },
  }

  const softwareSourceSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    "@id": schemaIds.sourceCode,
    name: siteConfig.name,
    description: siteConfig.description,
    url: siteConfig.url,
    codeRepository: siteConfig.repository,
    programmingLanguage: ["TypeScript", "JavaScript", "React", "CSS"],
    runtimePlatform: "Node.js",
    author: { "@id": schemaIds.person },
    license: "https://opensource.org/licenses/MIT",
    operatingSystem: "Cross-platform",
    applicationCategory: "DeveloperApplication",
    keywords:
      "React, UI components, Tailwind CSS, TypeScript, Framer Motion, Next.js, component library",
  }

  const personSchema = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": schemaIds.person,
    name: siteConfig.author.name,
    alternateName: ["sorkhademanthan", "Manthan"],
    url: siteConfig.author.portfolio,
    jobTitle: "Frontend Developer",
    knowsAbout: [
      "React",
      "TypeScript",
      "JavaScript",
      "Tailwind CSS",
      "Next.js",
      "UI/UX Design",
      "Web Development",
      "Frontend Development",
    ],
    sameAs: [siteConfig.author.twitter, siteConfig.author.github],
    mainEntityOfPage: { "@type": "WebPage", "@id": siteConfig.url },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareSourceSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema) }}
      />
    </>
  )
}
