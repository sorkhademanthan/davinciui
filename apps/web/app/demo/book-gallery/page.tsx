import {
  BookGallery,
  type BookGalleryPage,
} from "@workspace/ui/components/book-gallery";

const asset = (name: string) => `/images/book-gallery/${name}.webp?v=3`;

const pages: BookGalleryPage[] = [
  {
    frontImage: asset("page-4-front"),
    frontAlt: "Smiling man in sunglasses beside the sea in warm sunlight",
    backImage: asset("page-2-front"),
    backAlt: "Windswept man's profile blurred in warm amber light",
  },
  {
    frontImage: "/images/editorial-studies/vermilion-veil.webp",
    frontAlt: "Close-up portrait veiled in translucent vermilion fabric",
    backImage: asset("page-3-front"),
    backAlt: "Skier in a helmet and reflective visor carving through blue snow",
  },
  {
    frontImage: asset("page-1-front"),
    frontAlt: "Motion-blurred runner sprinting through red and orange light",
    backImage: asset("page-5-front"),
    backAlt: "Profile portrait in warm orange and teal double exposure",
  },
  {
    frontImage: asset("page-3-back"),
    frontAlt: "Portrait in a red beanie and mirrored ski goggles against blue",
    backImage: asset("page-1-back"),
    backAlt: "Profile silhouette in a wide-brimmed hat against vivid yellow",
  },
  {
    frontImage: asset("page-2-back"),
    frontAlt: "Portrait framed by a white fur-trimmed hood in icy blue light",
    backImage: asset("page-4-back"),
    backAlt: "Figure draped in flowing red fabric against a crimson backdrop",
  },
];

export default function BookGalleryDemo() {
  return (
    <main style={{ height: "100svh" }}>
      <BookGallery pages={pages} />
    </main>
  );
}
