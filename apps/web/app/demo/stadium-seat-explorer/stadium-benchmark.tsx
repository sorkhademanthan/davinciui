"use client";

import { useEffect, useRef, useState } from "react";
import {
  StadiumSeatExplorer,
  type StadiumSeatExplorerProps,
} from "@workspace/ui/components/stadium-seat-explorer";

type Metrics = Record<string, string>;
const fields = [
  "benchmarkStatus",
  "benchmarkSamples",
  "benchmarkTotalSamples",
  "benchmarkElapsedSeconds",
  "benchmarkSlowPercent",
  "benchmarkLongestFrame",
  "benchmarkGeometriesBaseline",
  "benchmarkGeometriesPeak",
  "benchmarkTexturesBaseline",
  "benchmarkTexturesPeak",
  "benchmarkProgramsBaseline",
  "benchmarkProgramsPeak",
  "benchmarkFps",
  "benchmarkFrameP50",
  "benchmarkFrameP95",
  "benchmarkCpuP95",
  "benchmarkGpuP50",
  "benchmarkGpuP95",
  "benchmarkGpuSamples",
  "benchmarkGpuTimer",
  "benchmarkGpu",
  "renderQuality",
  "qualityReason",
  "pixelRatio",
  "triangles",
  "drawCalls",
  "spectators",
  "nearSpectators",
  "players",
  "riggedPlayers",
  "crowdLod",
  "seatLod",
  "lightingPreset",
  "shadowMapSize",
  "setupMs",
  "firstFrameMs",
  "assetCacheBytes",
  "assetCacheHits",
  "assetCacheMisses",
  "programs",
  "textures",
  "geometries",
  "playerAsset",
  "canopyAsset",
  "facadeAsset",
] as const;

export function StadiumBenchmark({
  options,
  compact = false,
}: {
  options: StadiumSeatExplorerProps;
  compact?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState<Metrics>({});
  useEffect(() => {
    const refresh = () => {
      const canvas = root.current?.querySelector<HTMLCanvasElement>("canvas");
      if (!canvas) return;
      const result: Metrics = {};
      for (const field of fields) {
        const value = canvas.dataset[field];
        if (value !== undefined) result[field] = value;
      }
      result.resolution = `${canvas.width} × ${canvas.height}`;
      result.viewport = `${window.innerWidth} × ${window.innerHeight}`;
      result.devicePixelRatio = String(window.devicePixelRatio);
      setMetrics(result);
    };
    refresh();
    const timer = window.setInterval(refresh, 750);
    return () => window.clearInterval(timer);
  }, []);
  function exportReport() {
    const report = {
      recordedAt: new Date().toISOString(),
      schemaVersion: 2,
      scenario: "stadium-seat-explorer",
      browser: navigator.userAgent,
      measurements: metrics,
      notes:
        "Rolling up to 240 active draw intervals after 2.5s warmup. Draw cadence is capped at 30fps. GPU time is available only with disjoint timer support. Session totals and renderer resource counts reset on scenario changes or pause. Resource counts are not memory bytes. Browser results do not measure battery/thermal endurance.",
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "stadium-performance-report.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const count = Number(metrics.benchmarkSamples ?? 0);
  const available = count >= 30;
  return (
    <main ref={root} style={{ height: "100dvh" }}>
      <div
        style={{
          width: compact ? "min(390px, 100%)" : "100%",
          height: "100%",
          margin: "0 auto",
        }}
      >
        <StadiumSeatExplorer {...options} performanceDiagnostics />
      </div>
      <details
        open
        style={{
          position: "fixed",
          bottom: 12,
          right: 12,
          zIndex: 50,
          width: "min(355px, calc(100vw - 24px))",
          background: "#121a26",
          color: "#f8fafc",
          border: "1px solid #374151",
          borderRadius: 12,
          padding: 12,
          maxHeight: "calc(100dvh - 24px)",
          overflowY: "auto",
          fontSize: 12,
          boxShadow: "0 8px 30px #0005",
        }}
      >
        <summary style={{ fontWeight: 650, cursor: "pointer" }}>
          Performance benchmark ·{" "}
          {available ? metrics.renderQuality : "warming up"}
        </summary>
        <dl
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto",
            gap: "5px 12px",
            margin: "12px 0",
          }}
        >
          {[
            ["Rendered FPS", available ? metrics.benchmarkFps : "—"],
            [
              "Frame interval p95",
              available ? `${metrics.benchmarkFrameP95} ms` : "—",
            ],
            [
              "CPU submission p95",
              available ? `${metrics.benchmarkCpuP95} ms` : "—",
            ],
            [
              "GPU render p95",
              metrics.benchmarkGpuP95
                ? `${metrics.benchmarkGpuP95} ms`
                : "Unavailable",
            ],
            [
              "Triangles",
              metrics.triangles
                ? Number(metrics.triangles).toLocaleString()
                : "—",
            ],
            ["Draw calls", metrics.drawCalls ?? "—"],
            ["Render resolution", metrics.resolution ?? "—"],
            [
              "Rolling / total samples",
              count + " / " + (metrics.benchmarkTotalSamples ?? "—"),
            ],
            [
              "Session duration",
              metrics.benchmarkElapsedSeconds
                ? metrics.benchmarkElapsedSeconds + " s"
                : "—",
            ],
            [
              "Intervals over 50 ms",
              metrics.benchmarkSlowPercent
                ? metrics.benchmarkSlowPercent + "%"
                : "—",
            ],
            [
              "Geometries (base / peak)",
              (metrics.benchmarkGeometriesBaseline ?? "—") +
                " / " +
                (metrics.benchmarkGeometriesPeak ?? "—"),
            ],
            [
              "Textures (base / peak)",
              (metrics.benchmarkTexturesBaseline ?? "—") +
                " / " +
                (metrics.benchmarkTexturesPeak ?? "—"),
            ],
            [
              "Programs (base / peak)",
              (metrics.benchmarkProgramsBaseline ?? "—") +
                " / " +
                (metrics.benchmarkProgramsPeak ?? "—"),
            ],
            [
              "Asset cache",
              metrics.assetCacheBytes
                ? (Number(metrics.assetCacheBytes) / 1048576).toFixed(2) +
                  " MiB"
                : "—",
            ],
            [
              "First rendered frame",
              metrics.firstFrameMs ? metrics.firstFrameMs + " ms" : "—",
            ],
          ].map(([label, value]) => (
            <div key={label} style={{ display: "contents" }}>
              <dt style={{ color: "#b5c0cf" }}>{label}</dt>
              <dd
                style={{
                  margin: 0,
                  textAlign: "right",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <p style={{ fontSize: 11, color: "#b5c0cf", margin: "8px 0" }}>
          {metrics.benchmarkGpu ?? "GPU details pending"}
        </p>
        <p style={{ fontSize: 11, color: "#b5c0cf", margin: "8px 0" }}>
          Keep the seated match view visible and still for at least 60 seconds
          before exporting. A 30 FPS cap is intentional. Resource counts are not
          GPU memory bytes.
        </p>
        <button
          type="button"
          disabled={!available}
          onClick={exportReport}
          style={{
            width: "100%",
            padding: 8,
            borderRadius: 6,
            background: available ? "#f5f5f4" : "#374151",
            color: available ? "#17212d" : "#9ca3af",
            fontWeight: 600,
            cursor: available ? "pointer" : "not-allowed",
          }}
        >
          Export benchmark JSON
        </button>
      </details>
    </main>
  );
}
