import * as React from "react";
import { addPropertyControls, ControlType } from "framer";

// Place inside a Framer Collection List and bind these controls to CMS fields.
export default function ArcflowRecord(props: {
  src?: string;
  video?: string;
  title?: string;
  subtitle?: string;
  href?: string;
}) {
  return (
    <span
      hidden
      data-arcflow-record=""
      data-src={props.video || props.src}
      data-poster={props.src}
      data-type={props.video ? "video" : "image"}
      data-title={props.title}
      data-subtitle={props.subtitle}
      data-href={props.href}
    />
  );
}
addPropertyControls(ArcflowRecord, {
  src: { type: ControlType.Image, title: "Image" },
  video: { type: ControlType.String, title: "Video URL" },
  title: { type: ControlType.String, title: "Title" },
  subtitle: { type: ControlType.String, title: "Subtitle" },
  href: { type: ControlType.Link, title: "Project link" },
});
