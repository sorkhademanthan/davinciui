import { renderOgCard } from "@/components/seo/og-image";
import { getComponent } from "@/registry";

export const runtime = "edge";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

interface Props {
  params: Promise<{ slug: string }>;
}

function clampDescription(description: string | undefined) {
  if (!description) return undefined;
  const trimmed = description.trim();
  if (trimmed.length <= 110) return trimmed;
  const clipped = trimmed.slice(0, 110);
  const lastSpace = clipped.lastIndexOf(" ");
  const body = lastSpace > 60 ? clipped.slice(0, lastSpace) : clipped;
  return `${body.trimEnd()}…`;
}

export default async function Image({ params }: Props) {
  const { slug } = await params;
  const component = getComponent(slug);
  const title = component?.title ?? slug;
  const category = component?.category ?? "Component";

  return renderOgCard({
    eyebrow: category,
    title,
    description: clampDescription(component?.description),
  });
}
