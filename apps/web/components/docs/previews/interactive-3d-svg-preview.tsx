"use client";

import { Interactive3DSVG } from "@workspace/ui/components/interactive-3d-svg";

export function Interactive3DSVGPreview() {
  return (
    <div className="relative h-full min-h-[420px] w-full overflow-hidden bg-black">
      <Interactive3DSVG
        svgUrl="/images/logo/framer.svg"
        ariaLabel="The Framer mark as a holographic 3D object"
        className="h-full w-full"
      />
    </div>
  );
}
