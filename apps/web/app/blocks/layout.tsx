import type { Metadata } from "next";

import {
  LandingGuideLines,
  landingGutterClass,
} from "@/components/landing/landing-frame";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: {
    default: "Blocks",
    template: "%s | DavinciUI",
  },
  description: "Production-ready DavinciUI blocks for React applications.",
  robots: {
    index: true,
    follow: true,
  },
};

export default function BlocksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <LandingGuideLines />
      <SiteHeader />
      <main id="main-content" className="overflow-x-clip pt-18">
        <div
          data-blocks-layout
          className={cn(
            "min-h-[calc(100vh-4.5rem)] overflow-x-clip bg-background",
            landingGutterClass,
          )}
        >
          <div className="relative overflow-x-clip">{children}</div>
        </div>
      </main>
    </div>
  );
}
