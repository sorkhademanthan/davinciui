import { DocsPageLayout, type PropItem } from "@/components/docs-page-layout";
import {
  HallwayGalleryPlayground,
  HallwayGalleryPersonalizePanel,
} from "@/components/docs/previews/playgrounds/hallway-gallery";
import { readComponentSource } from "@/lib/source-code";

const usageCode = `"use client"

import { HallwayGallery } from "@/components/ui/hallway-gallery"

const items = [
  { src: "/work/cobalt-pool.webp", alt: "Cobalt Pool" },
  {
    type: "video" as const,
    src: "/work/studio-reel.mp4",
    poster: "/work/studio-reel.webp",
    alt: "Studio reel",
  },
]

export default function Work() {
  return (
    <div className="h-[75svh]">
      <HallwayGallery items={items} reflectionOpacity={0.18} />
    </div>
  )
}`;

const props: PropItem[] = [
  {
    name: "items",
    type: "readonly HallwayGalleryItem[]",
    description:
      "Gallery order. Each item accepts src, alt, an optional image or video type, and an optional video poster.",
  },
  {
    name: "cardWidth",
    type: "number",
    default: "4.25",
    description: "Panel width in scene units.",
  },
  {
    name: "cardHeight",
    type: "number",
    default: "2.65",
    description: "Panel height in scene units.",
  },
  {
    name: "corridorWidth",
    type: "number",
    default: "7.4",
    description: "Distance between both rows in scene units.",
  },
  {
    name: "spacing",
    type: "number",
    default: "6.6",
    description: "Depth gap between consecutive panels.",
  },
  {
    name: "yaw",
    type: "number",
    default: "82",
    description: "Inward rotation in degrees for each row.",
  },
  {
    name: "fov",
    type: "number",
    default: "56",
    description: "Desktop camera vertical field of view in degrees.",
  },
  {
    name: "parallax",
    type: "number",
    default: "0.32",
    description: "Camera movement in response to the pointer.",
  },
  {
    name: "scrollSpeed",
    type: "number",
    default: "0.018",
    description:
      "Distance traveled per wheel pixel. Set to 0 to leave wheel input to the page.",
  },
  {
    name: "dragSpeed",
    type: "number",
    default: "0.028",
    description: "Distance traveled per drag pixel.",
  },
  {
    name: "smoothing",
    type: "number",
    default: "6.5",
    description:
      "How quickly the camera catches up with input. Higher values settle faster.",
  },
  {
    name: "reflectionOpacity",
    type: "number",
    default: "0.18",
    description: "Mirror intensity from 0 to 1.",
  },
  {
    name: "theme",
    type: '"light" | "dark" | "system"',
    default: '"system"',
    description:
      "Follow the surrounding page theme, or force a colour scheme for the corridor, floor, and dust.",
  },
  {
    name: "reflectionFade",
    type: "number",
    default: "27",
    description: "Distance over which the floor reflection fades.",
  },
  {
    name: "floorY",
    type: "number",
    default: "-1.49",
    description: "Floor height in scene coordinates.",
  },
  {
    name: "floorColors",
    type: "readonly [string, string]",
    description: "Near and far floor colors.",
  },
  {
    name: "ceilingColors",
    type: "readonly [string, string]",
    description:
      "Center and edge colors for the ambient gradient above the floor.",
  },
  {
    name: "dustCount",
    type: "number",
    default: "160",
    description: "Number of airborne particles.",
  },
  {
    name: "dustOpacity",
    type: "number",
    default: "0.4",
    description: "Particle opacity from 0 to 1.",
  },
  {
    name: "dustColor",
    type: "string",
    description:
      "Particle colour. Defaults to the resolved light or dark theme palette.",
  },
  {
    name: "chromaticAberration",
    type: "number",
    default: "0.8",
    description: "Color separation while moving through the corridor.",
  },
  {
    name: "clickToOpen",
    type: "boolean",
    default: "true",
    description:
      "Open a panel in a vertical gallery. Scroll or drag to browse, then close to return to the current panel.",
  },
  {
    name: "staticPreview",
    type: "boolean",
    default: "false",
    description:
      "Render the poster-based preview without allocating a WebGL context.",
  },
];

export async function HallwayGalleryDocs() {
  return (
    <DocsPageLayout
      title="Hallway Gallery"
      description="A walk-through WebGL gallery with a live mirror floor, drifting dust, and image or video panels that turn into a scrollable vertical gallery."
      fullWidthPreview
      hideExamples
      preview={<HallwayGalleryPlayground />}
      personalizeContent={<HallwayGalleryPersonalizePanel />}
      previewCode={usageCode}
      usageCode={usageCode}
      installPackageName="hallway-gallery"
      installDependencies="three"
      installSourceCode={
        (await readComponentSource("hallway-gallery")) || undefined
      }
      installSourceFilename="components/ui/hallway-gallery.tsx"
      props={props}
      usageNote={
        <p>
          Give the gallery a sized parent. Use same-origin media or a host that
          allows CORS so WebGL can read the images and video frames. Set a video
          poster for static previews.
        </p>
      }
    />
  );
}
