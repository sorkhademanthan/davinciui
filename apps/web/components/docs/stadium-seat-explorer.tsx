import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `"use client"

import { StadiumSeatExplorer } from "@/components/ui/stadium-seat-explorer"

export default function Matchday() {
  return (
    <div style={{ height: "100svh" }}>
      <StadiumSeatExplorer
        venue="Spotify Camp Nou"
        audio
        allowAudioUpload
        audioLoop
        initialEnvironment="night"
        initialCrowdDensity={0.75}
        initialMatchActivity
        initialSeat={{ ring: 3, section: 24, row: 19, seat: 13 }}
        initialStage="section"
        unavailableSeats={[{ ring: 3, section: 24, row: 19, seat: 14 }]}
        tierPriceLabels={{ 1: "₹8,000", 2: "₹6,000", 3: "₹4,000" }}
        onSelectionChange={(seat) => console.log("Selection", seat)}
        onConfirm={(seat) => console.log("Local confirmation", seat)}
      />
    </div>
  )
}`;

export async function StadiumSeatExplorerDocs() {
  return (
    <DocsPageLayout
      title="Stadium Seat Explorer"
      description="Orbit a three-tier stadium, explore nearby seats and look around from a seated sightline, with adjustable crowds, daylight, sunset and floodlit night scenes."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame
          src="/demo/stadium-seat-explorer"
          title="Stadium Seat Explorer demo"
          fill
        />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="stadium-seat-explorer"
      installDependencies="three"
      installSourceFilename="components/ui/stadium-seat-explorer.tsx"
      installSourceCode={
        (await readComponentSource("stadium-seat-explorer")) ?? ""
      }
      props={[
        {
          name: "venue",
          type: "string",
          description:
            "Heading and accessible label for the stadium experience. Defaults to Spotify Camp Nou.",
        },
        {
          name: "accent",
          type: "string",
          description:
            "Hex colour for the primary action, highlighted section and seat marker. Defaults to #edbb00.",
        },
        {
          name: "audio / audioVolume",
          type: "boolean / number",
          description:
            "Show the optional recorded-audio control (off by default). Initial volume is 0–1. Playback requires an explicit user action.",
        },
        {
          name: "audioLoop",
          type: "boolean",
          description:
            "Initial repeat setting for the supplied recording. Defaults to false; the visitor can toggle repetition without restarting playback.",
        },
        {
          name: "audioSrc / audioLabel",
          type: "string / string",
          description:
            "Optional authorized same-origin recording URL and display label. No audio is bundled or loaded before Play. External origins are rejected.",
        },
        {
          name: "audioSoundscape",
          type: "{ crowd: string; drums?: string; goal?: string; anthem?: string }",
          description:
            "Optional authorized same-origin layered recordings. Explicit Play starts crowd/drums and an optional one-shot anthem; cues can be replayed independently. Crowd occupancy scales volume and cues duck the beds. audioSrc or a user upload takes precedence. No recordings are bundled.",
        },
        {
          name: "goalEventId",
          type: "string | number",
          description:
            "Change this ID when the host reports a goal to trigger the goal reaction while the soundscape is playing. The built-in passing animation does not generate goals.",
        },
        {
          name: "allowAudioUpload",
          type: "boolean",
          description:
            "Allow users to choose a local audio file; playback uses a browser object URL and never uploads the recording. Defaults to false.",
        },
        {
          name: "playerAsset / onPlayerAssetStatusChange",
          type: "string / (status) => void",
          description:
            "Optional same-origin skinned GLB implementing the published Davinci football v1 rig. Existing match paths drive all 22 characters; the original v2 asset uses distance-based skinned/instanced LOD, while custom compatible rigs retain their authored appearance. Invalid assets retain the procedural players. See the character=rig demo and player-portrait inspection.",
        },
        {
          name: "audioSpatial",
          type: "boolean",
          description:
            "Opt-in camera-aware stereo positioning and short room reflections for an authorized recording. Defaults to false; no recording is bundled or autoplayed.",
        },
        {
          name: "architectureAssets",
          type: "{ canopy?: string; facade?: string }",
          description:
            "Optional same-origin, self-contained static GLBs aligned to the existing pitch-centred metre coordinates (+Y up, +X along pitch length). Canopy replaces the shaped membrane and rigid cladding skins (including their soffits), not the permanent cable net, compression/tension rings, support columns or anchor hardware; façade replaces external glazing/frames. The seat map, camera, tier nosings, recessed hospitality bays, aisle reveals, open terrace railings, fixtures and lighting remain procedural. The original detailed façade uses the same sloped upper glazing as the fallback. Meshopt or uncompressed GLBs are supported; each invalid or failed model retains the procedural shell. Omit for the default venue. See model=detail for original PBR shells, or model=sample for small QA assets.",
        },
        {
          name: "onArchitectureStatusChange",
          type: '(status: { canopy: "procedural" | "loading" | "ready" | "fallback"; facade: "procedural" | "loading" | "ready" | "fallback" }) => void',
          description:
            "Reports independent architecture loading states. Loading or failing a supplied shell never resets selection or camera.",
        },
        {
          name: "appearance",
          type: '"daylight" | "clay"',
          description:
            "Daylight (default) uses original PBR fabric, concrete, steel, glazing and turf textures with HDR lighting and approximate diffuse fabric light transmission. Clay exposes the same calibrated geometry in a neutral palette. This is illustrative real-time shading, not measured venue photometry.",
        },
        {
          name: "initialEnvironment",
          type: '"daylight" | "sunset" | "night"',
          description:
            "Initial lighting preset (daylight by default). The Atmosphere menu switches sun, sky, membrane transmission, floodlights and window radiance without changing seat selection.",
        },
        {
          name: "initialCrowdDensity",
          type: "number",
          description:
            "Initial fraction of illustrative seats occupied, from 0 to 1. Defaults to 0. The selected seat is kept empty.",
        },
        {
          name: "initialMatchActivity",
          type: "boolean",
          description:
            "Show 22 articulated, anatomically proportioned generic footballers and a coordinated ball. Defaults to false in the library; the demo starts with match activity. Reduced motion and fixed views remain static.",
        },
        {
          name: "inspectionView",
          type: '"plan" | "exterior" | "middle-tribuna" | "lower-goal" | "upper-corner" | "upper-goal" | "roof-underside" | "roof-structure" | "player-detail" | "crowd-detail" | "player-portrait" | "crowd-portrait"',
          description:
            "Optional fixed review camera. Roof-underside looks up from the stands; roof-structure hides only canopy skins to expose the cable net and fittings, even with an optional GLB. Player-detail frames a generic footballer at pitch level; player-portrait and crowd-portrait review close-up human materials, hair and face detail. Omit for normal interactive mode.",
        },
        {
          name: "maxPixelRatio",
          type: "number",
          description:
            "Caps WebGL rendering resolution. Defaults to 1.5 and is clamped between 0.6 and 2.",
        },
        {
          name: "quality",
          type: '"auto" | "high" | "performance"',
          description:
            "Auto starts in high detail in wider layouts, uses Performance below 600px, and falls back to Performance after sustained slow active frame scheduling. Explicit profiles and fixed inspection cameras ignore adaptive changes. Both target a maximum of 30 FPS during steady match activity and preserve all seat IDs. Performance uses compact distant seats/spectators, section-based crowd culling, reduced pixel ratio and a smaller daylight shadow map.",
        },
        {
          name: "performanceDiagnostics",
          type: "boolean",
          description:
            "Opt-in local benchmark telemetry for active, stationary seat views: rolling frame cadence, CPU submission and non-blocking GPU timer queries when supported. Defaults to false; no GPU identity or timing is collected in ordinary previews. Use the demo with benchmark=1 to review or export results.",
        },
        {
          name: "reduceMotion",
          type: "boolean",
          description:
            "Force immediate camera transitions and still match activity. Defaults to false; the browser's reduced-motion preference is always respected.",
        },
        {
          name: "staticPreview",
          type: "boolean",
          description:
            "Skip WebGL entirely with a schematic static view while retaining seat selection and local confirmation. Defaults to false.",
        },
        {
          name: "pitchside",
          type: "boolean",
          description:
            "Enable first-person navigation on the modeled touchlines with movement controls and dugout viewpoints. Defaults to false. This is an illustrative walkable apron, not an official venue access map.",
        },
        {
          name: "experienceLink",
          type: "{ href: string; label: string }",
          description:
            "Optional host-provided navigation link to switch experience routes.",
        },
        {
          name: "initialSeat / initialStage",
          type: 'StadiumSeat / "overview" | "section" | "view"',
          description:
            "Optional starting seat and step, read on mount. Invalid seat IDs fall back to the default; omit initialStage to begin in overview. Use a new React key to reset the explorer.",
        },
        {
          name: "unavailableSeats",
          type: "readonly StadiumSeat[]",
          description:
            "Optional list of unavailable seat coordinates. They remain inspectable but cannot be confirmed. Replace the array immutably to update availability. This is a UI guard, not server reservation.",
        },
        {
          name: "tierPriceLabels",
          type: "Partial<Record<1 | 2 | 3, string>>",
          description:
            "Formatted display prices for tiers 1–3 in any currency. Missing tier labels use illustrative defaults. No payment or currency conversion is performed.",
        },
        {
          name: "onSelectionChange",
          type: "(seat: StadiumSeat) => void",
          description:
            "Reports the initial committed seat and subsequent seat ID changes, not atmosphere, camera or step changes.",
        },
        {
          name: "onConfirm",
          type: "(seat: StadiumSeat) => void",
          description:
            "Called once per local confirmation of an available seat. Ring is 1–3, section is 0–47, and row and seat are one-based. Validate inventory and pricing server-side before using the callback for booking.",
        },
        {
          name: "className / style",
          type: "string / CSSProperties",
          description: "Style and size the component container.",
        },
      ]}
    />
  );
}
