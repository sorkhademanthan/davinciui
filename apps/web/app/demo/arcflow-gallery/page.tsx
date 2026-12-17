import {
  ArcflowGallery,
  type ArcflowItem,
} from "@workspace/ui/components/arcflow-gallery";

const directory = "/images/segmented-image-carousel";
const collection: ArcflowItem[] = [
  {
    src: directory + "/concrete-oculus.jpg",
    title: "Oculus",
    subtitle: "Architecture · Concrete and light",
  },
  {
    src: directory + "/chrome-chair.jpg",
    title: "Chrome study",
    subtitle: "Objects · Material studies",
  },
  {
    src: directory + "/coastal-tree.jpg",
    title: "At the waterline",
    subtitle: "Landscape · Coastal forms",
  },
  {
    src: directory + "/spiral-staircase.jpg",
    title: "Turning stair",
    subtitle: "Architecture · Circulation",
  },
  {
    src: "/preview-videos/component-animations/spiral3dslider.mp4",
    poster: "/images/spiral-3d-slider/prism-portrait.webp",
    type: "video",
    title: "Portraits in motion",
    subtitle: "Moving image · Interaction study",
    href: "/docs/components/spiral-media-gallery",
  },
];

export default function ArcflowDemo() {
  return (
    <main style={{ height: "100svh" }}>
      <ArcflowGallery items={collection} />
    </main>
  );
}
