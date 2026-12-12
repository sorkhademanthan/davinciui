"use client";

import { Interactive3DSVG } from "@workspace/ui/components/interactive-3d-svg";

export function Interactive3DSVGPreview() {
  return (
    <div className="relative h-full min-h-[420px] w-full overflow-hidden bg-[#030303]">
      <Interactive3DSVG
        svgUrl="/images/logo/davinci-logo.svg"
        ariaLabel="The DavinciUI mark as a holographic 3D object"
        className="h-full w-full"
        depth={0.28}
        scale={1.04}
        quality="high"
        surfaceGrain={0.14}
        chromaticAberration={0.35}
      />
      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-white/45 backdrop-blur-sm">
        Drag to rotate
      </div>
    </div>
  );
}
