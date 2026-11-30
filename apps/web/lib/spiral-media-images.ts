export const SPIRAL_PREVIEW_IMAGES = [
  "/images/spiral-3d-slider/visor-portrait.webp",
  "/images/spiral-3d-slider/dark-glitch.webp",
  "/images/spiral-3d-slider/blue-double.webp",
  "/images/spiral-3d-slider/red-echo.webp",
  "/images/spiral-3d-slider/prism-portrait.webp",
] as const;

export function spiralPreviewSrcSet(src: string): string {
  return `${src.replace(".webp", "-480.webp")} 480w, ${src} 1000w`;
}

export const SPIRAL_PREVIEW_SIZES = "(min-width: 1024px) 400px, 280px";
