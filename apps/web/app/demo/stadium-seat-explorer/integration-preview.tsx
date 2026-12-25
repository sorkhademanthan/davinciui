"use client";

import { useRef, useState } from "react";
import {
  StadiumSeatExplorer,
  type StadiumSeat,
  type StadiumSeatExplorerProps,
} from "@workspace/ui/components/stadium-seat-explorer";

const sampleSeat: StadiumSeat = { ring: 3, section: 24, row: 19, seat: 13 };
const sampleUnavailable = [13, 14, 17].map((seat) => ({
  ...sampleSeat,
  seat,
}));

function seatLabel(value: StadiumSeat | null) {
  return value
    ? `Section ${value.ring * 100 + value.section + 1} · Row ${value.row} · Seat ${value.seat}`
    : "None";
}

export function IntegrationPreview({
  options,
  instance = 1,
  debug = false,
}: {
  options: StadiumSeatExplorerProps;
  instance?: number;
  debug?: boolean;
}) {
  const [selected, setSelected] = useState<StadiumSeat | null>(null);
  const [confirmed, setConfirmed] = useState<StadiumSeat | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [modelsEnabled, setModelsEnabled] = useState(true);
  const [debugMessage, setDebugMessage] = useState("");
  const inventory = blocked
    ? [...sampleUnavailable, { ...sampleSeat, seat: 15 }]
    : sampleUnavailable;
  function simulateContextLoss() {
    const canvas =
      root.current?.querySelector<HTMLCanvasElement>(".st-host canvas");
    const extension = canvas
      ?.getContext("webgl2")
      ?.getExtension("WEBGL_lose_context");
    if (!extension) {
      setDebugMessage("No active WebGL loss extension.");
      return;
    }
    extension.loseContext();
    setDebugMessage("Context loss requested.");
  }
  return (
    <div
      ref={root}
      style={{
        height: "100%",
        display: "grid",
        gridTemplateRows: "minmax(0, 1fr) auto",
      }}
    >
      <StadiumSeatExplorer
        {...options}
        architectureAssets={
          modelsEnabled ? options.architectureAssets : undefined
        }
        venue={instance === 1 ? "Stadium Seat Explorer" : "Second explorer"}
        initialSeat={options.initialSeat ?? sampleSeat}
        initialStage={options.initialStage ?? "section"}
        unavailableSeats={inventory}
        tierPriceLabels={{ 1: "₹8,000", 2: "₹6,000", 3: "₹4,000" }}
        onSelectionChange={(value) => {
          setSelected(value);
          setConfirmed(null);
        }}
        onConfirm={setConfirmed}
      />
      <div
        aria-label="Integration events"
        style={{
          padding: "10px 16px",
          background: "#151d2b",
          color: "#f5f0e7",
          fontSize: 12,
          lineHeight: 1.5,
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 24px",
          justifyContent: "space-between",
        }}
      >
        <span>Sample inventory · Not a ticket sale</span>
        <span data-integration-selection>Selection: {seatLabel(selected)}</span>
        <span data-integration-confirmation>
          Confirmation event: {seatLabel(confirmed)}
        </span>
        {debug && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              width: "100%",
            }}
          >
            <button
              type="button"
              style={{
                border: "1px solid #aab4c0",
                padding: "4px 8px",
                borderRadius: 4,
              }}
              onClick={simulateContextLoss}
            >
              Simulate WebGL context loss
            </button>
            <button
              type="button"
              style={{
                border: "1px solid #aab4c0",
                padding: "4px 8px",
                borderRadius: 4,
              }}
              onClick={() => setBlocked((current) => !current)}
            >
              {blocked ? "Release sample seat 15" : "Block sample seat 15"}
            </button>
            {options.architectureAssets && (
              <button
                type="button"
                style={{
                  border: "1px solid #aab4c0",
                  padding: "4px 8px",
                  borderRadius: 4,
                }}
                onClick={() => setModelsEnabled((current) => !current)}
              >
                {modelsEnabled ? "Use procedural shells" : "Load GLB shells"}
              </button>
            )}
            <span role="status">{debugMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
}
