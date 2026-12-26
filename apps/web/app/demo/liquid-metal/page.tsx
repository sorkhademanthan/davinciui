"use client";

import {
  DAVINCI_METAL_LOGO,
  LiquidMetal,
  liquidMetalVariants,
  type LiquidMetalTheme,
} from "@workspace/ui/components/liquid-metal";
import {
  demoBoolean,
  demoEnum,
  demoNumber,
  demoString,
  useDemoSearchParams,
} from "@/lib/demo-search-params";

const themes: readonly LiquidMetalTheme[] = ["system", "light", "dark"];

function optionalNumber(params: URLSearchParams, key: string) {
  const raw = params.get(key);
  if (raw === null || raw === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

export default function LiquidMetalDemo() {
  const params = useDemoSearchParams();
  if (!params) return null;

  const imageSrc = demoString(params, "imageSrc", DAVINCI_METAL_LOGO);
  const background = demoString(params, "background", "");

  return (
    <main className="h-dvh min-h-[320px] w-full overflow-hidden">
      <LiquidMetal
        imageSrc={imageSrc}
        ariaLabel={
          imageSrc === DAVINCI_METAL_LOGO
            ? "Davinci UI logo with liquid metal reflections"
            : "Liquid metal graphic"
        }
        variant={demoEnum(params, "variant", liquidMetalVariants, "prism")}
        speed={demoNumber(params, "speed", 0.7)}
        scale={demoNumber(params, "scale", 0.58)}
        dispersion={optionalNumber(params, "dispersion")}
        edge={optionalNumber(params, "edge")}
        patternBlur={optionalNumber(params, "patternBlur")}
        liquify={optionalNumber(params, "liquify")}
        patternScale={optionalNumber(params, "patternScale")}
        theme={demoEnum(params, "theme", themes, "system")}
        background={background || undefined}
        grain={demoBoolean(params, "grain", true)}
      />
    </main>
  );
}
