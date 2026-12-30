"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import {
  AirtableLogo,
  AsanaLogo,
  DiscordLogo,
  DropboxLogo,
  FigmaLogo,
  FramerLogo,
  GoogleDriveLogo,
  NotionLogo,
  StripeLogo,
  SupabaseLogo,
  VercelLogo,
  WebflowLogo,
} from "./logos";

export type IntegrationsVariant = "default" | "monochrome";

export type IntegrationItem = {
  id: string;
  name: string;
  logo: ReactNode;
  darkLogo?: ReactNode;
  href?: string;
};

export type Integrations01Props = {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  integrations?: readonly IntegrationItem[];
  ctaLabel?: string;
  ctaHref?: string;
  onCtaClick?: () => void;
  showCta?: boolean;
  variant?: IntegrationsVariant;
  className?: string;
};

export const defaultIntegrations: readonly IntegrationItem[] = [
  { id: "notion", name: "Notion", logo: <NotionLogo /> },
  { id: "figma", name: "Figma", logo: <FigmaLogo /> },
  { id: "vercel", name: "Vercel", logo: <VercelLogo /> },
  { id: "stripe", name: "Stripe", logo: <StripeLogo /> },
  { id: "dropbox", name: "Dropbox", logo: <DropboxLogo /> },
  { id: "supabase", name: "Supabase", logo: <SupabaseLogo /> },
  { id: "framer", name: "Framer", logo: <FramerLogo /> },
  { id: "discord", name: "Discord", logo: <DiscordLogo /> },
  {
    id: "google-drive",
    name: "Google Drive",
    logo: <GoogleDriveLogo />,
  },
  { id: "webflow", name: "Webflow", logo: <WebflowLogo /> },
  { id: "airtable", name: "Airtable", logo: <AirtableLogo /> },
  { id: "asana", name: "Asana", logo: <AsanaLogo /> },
];

const cardClass =
  "group flex h-[88px] min-w-0 items-center justify-center rounded-lg border border-line bg-background px-3 py-4 transition-colors duration-200 min-[375px]:h-[96px] sm:h-[104px] sm:px-4 lg:h-[112px]";

const interactiveCardClass =
  "hover:border-foreground/20 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function IntegrationLogo({
  item,
  monochrome,
}: {
  item: IntegrationItem;
  monochrome: boolean;
}) {
  return (
    <span
      className={cn(
        "flex h-8 w-full min-w-0 max-w-[152px] items-center justify-center text-foreground dark:[&_.logo-plate]:hidden [&_svg]:block [&_svg]:h-full [&_svg]:w-full",
        monochrome &&
          "[&_.logo-plate]:hidden [&_svg]:brightness-0 dark:[&_svg]:invert",
      )}
    >
      {item.darkLogo ? (
        <>
          <span className="flex h-full w-full items-center justify-center dark:hidden">
            {item.logo}
          </span>
          <span className="hidden h-full w-full items-center justify-center dark:flex">
            {item.darkLogo}
          </span>
        </>
      ) : (
        item.logo
      )}
    </span>
  );
}

function IntegrationCard({
  item,
  monochrome,
}: {
  item: IntegrationItem;
  monochrome: boolean;
}) {
  const content = (
    <>
      <IntegrationLogo item={item} monochrome={monochrome} />
      <span className="sr-only">{item.name}</span>
    </>
  );

  if (item.href) {
    return (
      <a
        href={item.href}
        aria-label={item.name}
        className={cn(cardClass, interactiveCardClass)}
      >
        {content}
      </a>
    );
  }

  return <div className={cn(cardClass)}>{content}</div>;
}

export function Integrations01({
  id = "integrations",
  eyebrow = "CONNECTED ECOSYSTEM",
  title = "Better together.",
  description = "Connect the tools you love. Build the workflow that works for you.",
  integrations = defaultIntegrations,
  ctaLabel = "View all integrations",
  ctaHref = "#integrations",
  onCtaClick,
  showCta = true,
  variant = "default",
  className,
}: Integrations01Props) {
  const headingId = useId();
  const monochrome = variant === "monochrome";
  const ctaClass =
    "inline-flex min-h-11 items-center justify-center rounded-lg border border-foreground/20 bg-transparent px-4 py-2.5 font-mono text-[13px] font-medium tracking-[0.08em] text-foreground uppercase transition-colors duration-200 hover:border-foreground/40 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-sm";

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("w-full bg-background text-foreground", className)}
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 py-16 min-[375px]:px-5 sm:px-8 sm:py-20 lg:px-16 lg:py-24">
        <div className="flex flex-col gap-7 md:gap-8 lg:flex-row lg:items-start lg:justify-between lg:gap-16">
          <div className="min-w-0 max-w-3xl">
            <p className="inline-flex items-center rounded-[4px] bg-muted px-2 py-1 font-mono text-[10px] leading-none font-medium tracking-[0.12em] text-muted-foreground uppercase sm:text-[11px]">
              {eyebrow}
            </p>
            <h2
              id={headingId}
              className="mt-4 text-[30px] leading-[1.12] font-medium tracking-[-0.03em] text-balance sm:text-[36px] md:text-[42px] lg:text-[48px]"
            >
              {title}
            </h2>
          </div>
          <p className="max-w-[480px] text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7 lg:shrink-0 lg:pt-0.5 lg:text-right">
            {description}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-2 sm:mt-14 md:grid-cols-3 md:gap-2.5 lg:mt-[76px] lg:grid-cols-4 lg:gap-3">
          {integrations.map((item) => (
            <IntegrationCard
              key={item.id}
              item={item}
              monochrome={monochrome}
            />
          ))}
        </div>

        {showCta ? (
          <div className="mt-12 flex justify-center sm:mt-14 lg:mt-16">
            {ctaHref ? (
              <a href={ctaHref} onClick={onCtaClick} className={ctaClass}>
                {ctaLabel}
              </a>
            ) : onCtaClick ? (
              <button type="button" onClick={onCtaClick} className={ctaClass}>
                {ctaLabel}
              </button>
            ) : (
              <span className={ctaClass}>{ctaLabel}</span>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default Integrations01;
