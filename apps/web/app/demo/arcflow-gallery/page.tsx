import { ArcflowGallery } from "@workspace/ui/components/arcflow-gallery";

const collection = [
  {
    src: "/images/water-reflection-carousel/prismatic-moss.webp",
    alt: "Iridescent glass sphere floating above moss and yellow flowers",
    title: "Prism / Bloom",
  },
  {
    src: "/images/water-reflection-carousel/vermilion-lacquer.webp",
    alt: "Black lacquer sculpture against flowing red fabric",
    title: "Red / Echo",
  },
  {
    src: "/images/water-reflection-carousel/cobalt-pool.webp",
    alt: "Chrome sphere above a bright blue pool",
    title: "Blue / Hour",
  },
  {
    src: "/images/water-reflection-carousel/ivory-arches.webp",
    alt: "Ivory arches and a sphere beside folded silver foil",
    title: "Silver / Frame",
  },
  {
    src: "/images/water-reflection-carousel/emerald-blossoms.webp",
    alt: "Emerald glass cube surrounded by pink blossoms",
    title: "Green / Veil",
  },
  {
    src: "/images/water-reflection-carousel/amber-dunes.webp",
    alt: "Translucent orange fabric sweeping over sand dunes",
    title: "Orange / Haze",
  },
];
export default function ArcflowDemo() {
  return (
    <main style={{ height: "100svh" }}>
      <ArcflowGallery
        items={collection}
        cardWidth={350}
        cardHeight={365}
        gap={11}
        cornerRadius={8}
        curvature={0.7}
        background="#142025"
      />
    </main>
  );
}
