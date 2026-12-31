import {
  StadiumSeatExplorer,
  type StadiumAppearance,
  type StadiumEnvironment,
  type StadiumInspectionView,
  type StadiumRenderQuality,
  type StadiumSeatExplorerProps,
} from "@workspace/ui/components/stadium-seat-explorer";

import { getLocalStadiumSoundscape } from "@/lib/stadium-local-audio";

import { StadiumBenchmark } from "./stadium-benchmark";
import { IntegrationPreview } from "./integration-preview";

const inspectionViews = [
  "plan",
  "exterior",
  "middle-tribuna",
  "lower-goal",
  "upper-corner",
  "upper-goal",
  "roof-underside",
  "roof-structure",
  "player-detail",
  "crowd-detail",
  "crowd-portrait",
  "player-portrait",
] as const;

export default async function StadiumSeatExplorerDemo({
  searchParams,
}: {
  searchParams: Promise<{
    inspection?: string;
    experience?: string;
    appearance?: string;
    environment?: string;
    crowd?: string;
    match?: string;
    quality?: string;
    motion?: string;
    static?: string;
    integration?: string;
    debug?: string;
    instances?: string;
    seat?: string;
    stage?: string;
    model?: string;
    character?: string;
    acoustics?: string;
    benchmark?: string;
    benchmarkViewport?: string;
  }>;
}) {
  const {
    inspection,
    experience,
    appearance: requestedAppearance,
    environment,
    crowd,
    match,
    quality: requestedQuality,
    motion,
    static: staticMode,
    integration,
    debug,
    instances,
    seat: requestedSeat,
    stage: requestedStage,
    model,
    character,
    acoustics,
    benchmark,
    benchmarkViewport,
  } = await searchParams;
  const inspectionView = inspectionViews.find(
    (view): view is StadiumInspectionView => view === inspection,
  );
  const appearance: StadiumAppearance =
    requestedAppearance === "clay" ||
    (!requestedAppearance &&
      inspectionView &&
      inspectionView !== "player-detail" &&
      inspectionView !== "player-portrait" &&
      inspectionView !== "crowd-detail" &&
      inspectionView !== "crowd-portrait" &&
      !environment &&
      !crowd &&
      !match &&
      !model)
      ? "clay"
      : "daylight";
  const defaultMatchday =
    !inspectionView && integration !== "1" && appearance === "daylight";
  const initialEnvironment: StadiumEnvironment =
    environment === "sunset" ||
    environment === "night" ||
    environment === "daylight"
      ? environment
      : defaultMatchday
        ? "night"
        : "daylight";
  const quality: StadiumRenderQuality =
    requestedQuality === "high" || requestedQuality === "performance"
      ? requestedQuality
      : "auto";
  const occupancy = Number(
    crowd ??
      (defaultMatchday ||
      inspectionView === "crowd-detail" ||
      inspectionView === "crowd-portrait"
        ? 90
        : 0),
  );
  const initialCrowdDensity = Number.isFinite(occupancy)
    ? Math.min(1, Math.max(0, occupancy / 100))
    : 0;
  // The regular demo opens in the stands; explicit review and integration
  // routes preserve their existing selection and overview behavior.
  const immersiveStart =
    defaultMatchday &&
    !requestedStage &&
    !requestedSeat &&
    crowd === undefined &&
    match === undefined &&
    staticMode !== "1";
  const values = requestedSeat?.split("-").map(Number);
  // All IDs are validated again in the component before being used.
  const initialSeat =
    values?.length === 4
      ? {
          ring: values[0]!,
          section: values[1]!,
          row: values[2]!,
          seat: values[3]!,
        }
      : immersiveStart
        ? { ring: 3, section: 12, row: 12, seat: 13 }
        : undefined;
  const initialStage =
    requestedStage === "overview" ||
    requestedStage === "section" ||
    requestedStage === "view"
      ? requestedStage
      : immersiveStart
        ? "view"
        : undefined;
  // Detailed original PBR shells for the regular demo; the library remains
  // procedural by default. Explicit QA routes preserve the smaller fixtures.
  const architectureAssets =
    model === "detail" || (!model && defaultMatchday && staticMode !== "1")
      ? {
          canopy: "/stadium-assets/canopy-detail.glb",
          facade: "/stadium-assets/facade-detail.glb",
        }
      : model === "sample"
        ? {
            canopy: "/stadium-assets/canopy-fixture.glb",
            facade: "/stadium-assets/facade-fixture.glb",
          }
        : model === "partial"
          ? {
              canopy: "/stadium-assets/canopy-fixture.glb",
              facade: "/stadium-assets/canopy-fixture.glb",
            }
          : model === "missing"
            ? {
                canopy: "/stadium-assets/missing.glb",
                facade: "/stadium-assets/facade-fixture.glb",
              }
            : undefined;
  const pitchside =
    experience === "pitchside" &&
    !inspectionView &&
    integration !== "1" &&
    benchmark !== "1";
  const options: StadiumSeatExplorerProps = {
    pitchside,
    coachAsset:
      pitchside && character !== "procedural"
        ? "/stadium-assets/coach-human.glb"
        : undefined,
    experienceLink:
      !inspectionView && integration !== "1" && benchmark !== "1"
        ? {
            href: pitchside
              ? "/demo/stadium-seat-explorer"
              : "/demo/stadium-seat-explorer?experience=pitchside",
            label: pitchside ? "← Seat explorer" : "Explore pitchside →",
          }
        : undefined,
    architectureAssets,
    playerAsset:
      character === "missing"
        ? "/stadium-assets/missing-player.glb"
        : character === "invalid"
          ? "/stadium-assets/canopy-detail.glb"
          : character === "rig" || !character
            ? "/stadium-assets/player-rig.glb"
            : undefined,
    audioSpatial: acoustics !== "off",
    performanceDiagnostics: benchmark === "1",
    audio: !inspectionView,
    audioLabel: "Stadium recording",
    audioSoundscape:
      defaultMatchday && benchmark !== "1" && staticMode !== "1"
        ? getLocalStadiumSoundscape()
        : undefined,
    audioLoop: defaultMatchday,
    allowAudioUpload: !inspectionView,
    appearance,
    inspectionView,
    initialEnvironment,
    initialCrowdDensity,
    initialMatchActivity:
      match === "1" ||
      inspectionView === "player-detail" ||
      inspectionView === "player-portrait" ||
      (match === undefined && defaultMatchday),
    quality,
    reduceMotion: motion === "reduce",
    staticPreview: staticMode === "1",
    initialSeat,
    initialStage,
  };
  if (integration === "1") {
    const multiple = instances === "2";
    return (
      <main
        style={
          multiple
            ? { display: "grid", gap: 16, padding: 12 }
            : { height: "100dvh" }
        }
      >
        <div style={{ height: multiple ? "min(850px, 100dvh)" : "100%" }}>
          <IntegrationPreview options={options} debug={debug === "1"} />
        </div>
        {multiple && (
          <div style={{ height: "min(850px, 100dvh)" }}>
            <IntegrationPreview
              options={options}
              instance={2}
              debug={debug === "1"}
            />
          </div>
        )}
      </main>
    );
  }
  if (benchmark === "1")
    return (
      <StadiumBenchmark
        options={options}
        compact={benchmarkViewport === "compact"}
      />
    );
  return (
    <main style={{ height: "100dvh" }}>
      <StadiumSeatExplorer {...options} />
    </main>
  );
}
