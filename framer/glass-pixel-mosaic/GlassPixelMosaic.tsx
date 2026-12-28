import * as React from "react";
import { addPropertyControls, ControlType, RenderTarget } from "framer";
import {
  GlassPixelMosaic as Mosaic,
  type GlassPixelMosaicProps,
} from "./glass-pixel-mosaic";

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 640
 * @framerIntrinsicHeight 420
 */
export default function GlassPixelMosaic({
  image,
  video,
  useTint,
  canvasPreview = true,
  ...props
}: GlassPixelMosaicProps & {
  image?: string;
  video?: string;
  useTint?: boolean;
  canvasPreview?: boolean;
}) {
  const editing = RenderTarget.current() === RenderTarget.canvas;
  return (
    <Mosaic
      {...props}
      src={props.mediaType === "video" ? video : image}
      mediaType={props.mediaType === "video" && video ? "video" : "image"}
      tint={useTint ? props.tint : undefined}
      livePreview={!editing || canvasPreview}
    />
  );
}
const number = (
  title: string,
  defaultValue: number,
  min: number,
  max: number,
  step: number,
) => ({
  type: ControlType.Number as const,
  title,
  defaultValue,
  min,
  max,
  step,
});
addPropertyControls(GlassPixelMosaic, {
  mediaType: {
    type: ControlType.Enum,
    title: "Media",
    options: ["image", "video"],
    defaultValue: "image",
  },
  image: {
    type: ControlType.Image,
    title: "Image",
    hidden: (p) => p.mediaType === "video",
  },
  video: {
    type: ControlType.File,
    title: "Video",
    allowedFileTypes: ["mp4", "webm", "mov"],
    hidden: (p) => p.mediaType !== "video",
  },
  alt: {
    type: ControlType.String,
    title: "Description",
    defaultValue: "Glass mosaic",
  },
  fit: {
    type: ControlType.Enum,
    options: ["cover", "contain"],
    defaultValue: "cover",
  },
  canvasPreview: {
    type: ControlType.Boolean,
    title: "Live canvas",
    defaultValue: true,
  },
  mode: {
    type: ControlType.Enum,
    options: ["liquid", "kinetic", "pulse", "static"],
    defaultValue: "liquid",
  },
  tileSize: number("Tile size", 17, 3, 80, 1),
  grout: number("Grout", 0.85, 0, 8, 0.05),
  bevel: number("Bevel", 0.82, 0, 2, 0.05),
  refraction: number("Refraction", 0.22, 0, 1, 0.02),
  bloom: number("Bloom", 0.7, 0, 2, 0.05),
  trailLength: number("Wake length", 0.65, 0, 2, 0.05),
  trailAngle: number("Wake angle", 15, -180, 180, 1),
  grain: number("Grain", 0.18, 0, 1, 0.02),
  useTint: {
    type: ControlType.Boolean,
    title: "Tint glow",
    defaultValue: false,
  },
  tint: {
    type: ControlType.Color,
    defaultValue: "#77eadd",
    hidden: (p) => !p.useTint,
  },
  background: { type: ControlType.Color, defaultValue: "#080c13" },
  cursorRadius: number("Radius", 96, 16, 300, 1),
  force: number("Force", 1, 0, 2, 0.05),
  prism: number("Prism", 2.5, 0, 12, 0.25),
  waveSpeed: number("Wave speed", 1, 0, 4, 0.1),
});
