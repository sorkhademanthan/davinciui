import type { Metadata } from "next";
import { absoluteUrl } from "@/lib/site";
import { versionedOgUrl } from "@/lib/seo";

const ogImageUrl = versionedOgUrl(absoluteUrl("/docs/mcp/og-card"));

export const metadata: Metadata = {
  title: "MCP Server Setup",
  description:
    "Connect DavinciUI's 140+ component registry to your AI coding assistant via the shadcn MCP server. Setup for Cursor, Windsurf, and Claude Code.",
  alternates: {
    canonical: absoluteUrl("/docs/mcp"),
  },
  openGraph: {
    title: "MCP Server Setup",
    description:
      "Let your AI agent install DavinciUI components directly. Registry setup for the shadcn MCP server.",
    images: [{ url: ogImageUrl, width: 1200, height: 630, alt: "MCP Server Setup" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MCP Server Setup",
    description:
      "Let your AI agent install DavinciUI components directly. Registry setup for the shadcn MCP server.",
    images: [ogImageUrl],
  },
};

export default function McpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
