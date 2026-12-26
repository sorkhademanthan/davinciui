import { LiquidMetal } from "@workspace/ui/components/liquid-metal";

export default function LiquidMetalDemo() {
  return (
    <main style={{ minHeight: "100svh", background: "#000", display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ width: "min(72vmin, 640px)", aspectRatio: "1 / 1" }}>
        <LiquidMetal
          imageSrc="/images/logo/davinci-logo.svg"
          background="#000000"
          ariaLabel="Davinci UI liquid metal logo"
        />
      </div>
    </main>
  );
}
