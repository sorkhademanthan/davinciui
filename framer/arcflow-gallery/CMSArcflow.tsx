import * as React from "react";
import { addPropertyControls, ControlType } from "framer";
import { ArcflowGallery, type ArcflowItem } from "./arcflow-gallery";

/** @framerSupportedLayoutWidth any */
/** @framerSupportedLayoutHeight any */
export default function CMSArcflow({
  collection,
  items = [],
  style,
  captionFont,
  captionColor,
  captionAlign,
  ...settings
}: {
  collection?: React.ReactNode;
  items?: ArcflowItem[];
  style?: React.CSSProperties;
  curvature?: number;
  gap?: number;
  cardWidth?: number;
  cardHeight?: number;
  drift?: number;
  smoothing?: number;
  captionFont?: React.CSSProperties;
  captionColor?: string;
  captionAlign?: React.CSSProperties["textAlign"];
  cornerRadius?: number;
  intro?: boolean;
  background?: string;
}) {
  const source = React.useRef<HTMLDivElement>(null);
  const [records, setRecords] = React.useState<ArcflowItem[]>([]);
  React.useEffect(() => {
    const host = source.current;
    if (!host) return;
    function sync() {
      const rows = Array.from(
        host!.querySelectorAll<HTMLElement>("[data-arcflow-record]"),
      );
      setRecords(
        rows
          .filter((row) => row.dataset.src)
          .map(({ dataset: d }) => ({
            src: d.src!,
            title: d.title || "",
            subtitle: d.subtitle,
            href: d.href,
            poster: d.poster,
            type: d.type === "video" ? "video" : "image",
          })),
      );
    }
    const observer = new MutationObserver(sync);
    observer.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
    });
    sync();
    return () => observer.disconnect();
  }, [collection]);
  return (
    <div style={{ height: "100%", width: "100%", ...style }}>
      <div ref={source} hidden>
        {collection}
      </div>
      <ArcflowGallery
        items={collection ? records : items}
        captionStyle={{
          ...captionFont,
          color: captionColor,
          textAlign: captionAlign,
        }}
        {...settings}
      />
    </div>
  );
}
addPropertyControls(CMSArcflow, {
  collection: { type: ControlType.ComponentInstance, title: "Collection" },
  items: {
    type: ControlType.Array,
    control: {
      type: ControlType.Object,
      controls: {
        src: { type: ControlType.String, title: "Media URL" },
        type: { type: ControlType.Enum, options: ["image", "video"] },
        title: { type: ControlType.String },
        subtitle: { type: ControlType.String },
        href: { type: ControlType.Link },
      },
    },
  },
  curvature: {
    type: ControlType.Number,
    min: -0.7,
    max: 2,
    step: 0.05,
    defaultValue: 0.55,
  },
  cardWidth: { type: ControlType.Number, min: 40, max: 800, defaultValue: 290 },
  cardHeight: {
    type: ControlType.Number,
    min: 40,
    max: 800,
    defaultValue: 310,
  },
  drift: {
    type: ControlType.Number,
    min: -2,
    max: 2,
    step: 0.01,
    defaultValue: 0.12,
  },
  smoothing: {
    type: ControlType.Number,
    min: 0,
    max: 400,
    defaultValue: 90,
    unit: "ms",
  },
  captionFont: { type: ControlType.Font, controls: "extended" },
  captionColor: { type: ControlType.Color, defaultValue: "#edece7" },
  captionAlign: {
    type: ControlType.Enum,
    options: ["left", "center", "right"],
    defaultValue: "left",
  },
  gap: { type: ControlType.Number, min: 0, max: 80, defaultValue: 18 },
  cornerRadius: { type: ControlType.Number, min: 0, max: 80, defaultValue: 12 },
  intro: { type: ControlType.Boolean, defaultValue: true },
  background: { type: ControlType.Color, defaultValue: "#22261f" },
});
