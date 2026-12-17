# CMS Arcflow Gallery

Create three code files in your Framer project. Copy the shared implementation from `packages/ui/src/components/arcflow-gallery.tsx` into `arcflow-gallery.tsx`, then add the adjacent `CMSArcflow.tsx` and `ArcflowRecord.tsx` files. The renderer imports the `three` package.

Insert CMSArcflow and give it a height. For manually supplied media, populate Items with image or video URLs and captions.

For CMS content, place ArcflowRecord inside a Collection List item. Bind its Image, Video URL, Title, Subtitle and Project link controls to your collection fields. Connect that list to CMSArcflow’s Collection slot. The gallery follows the rendered list order and updates when the list changes. A video URL takes precedence over the image, which also serves as its poster.
