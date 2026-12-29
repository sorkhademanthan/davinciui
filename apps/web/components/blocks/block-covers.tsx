import { ChevronRight } from "lucide-react";
import { FocusDeckCover } from "@/registry/blocks/focus-deck/focus-deck";
import { AlpinePanorama } from "@/registry/blocks/alpine-footer/alpine-footer";
import {
  FooterEmblem,
  FooterWordmark,
} from "@/registry/blocks/wordmark-footer/wordmark-footer";
import { OrbitDashboard } from "@/registry/blocks/product-tour-01/orbit-dashboard";
import { PricingCover } from "./pricing-cover";
import type { BlockIndexName } from "@/registry/generated/block-index";

function CsvDataProCover() {
  const rows = [
    ["Rhea Kapoor", "Northpeak", "Scale", "Active", "$620", "88%"],
    ["Julian Park", "Cinder Labs", "Growth", "Trial", "$190", "71%"],
    ["Daniel Cho", "Harborlane", "Enterprise", "Active", "$2,840", "79%"],
    ["Aisha Rahman", "Pavilion Health", "Growth", "Paused", "$240", "42%"],
  ]
  const dot: Record<string,string> = { Active: "#15803d", Trial: "#b45309", Paused: "#b91c1c" }
  return (
    <div className="flex size-full items-center justify-center bg-[#F3F3F4] p-[3.5cqw] text-[#16161a] dark:bg-[#111113] dark:text-[#f4f4f5]">
      <div className="w-full rounded-[2cqw] border border-[#e8e8ec] bg-white p-[2.6cqw] shadow-[0_1px_2px_rgba(20,20,30,.05),0_14px_30px_-14px_rgba(20,20,30,.2)] dark:border-[#2d2d32] dark:bg-[#141416]">
        <div className="mb-[1.8cqw] flex items-center justify-between">
          <div className="flex items-center gap-[1cqw]"><div className="text-[2.5cqw] font-semibold tracking-[-0.02em]">Customers</div><div className="rounded-full border border-[#e8e8ec] px-[1cqw] py-[.2cqw] text-[1cqw] text-[#686874] dark:border-[#2d2d32] dark:text-[#a1a1aa]">72 records</div></div>
          <div className="flex gap-[.8cqw]"><div className="h-[3.2cqw] w-[9cqw] rounded-[.9cqw] border border-[#e8e8ec] dark:border-[#2d2d32]" /><div className="h-[3.2cqw] w-[9cqw] rounded-[.9cqw] bg-[rgb(91,91,214)]" /></div>
        </div>
        <div className="mb-[1.8cqw] flex gap-[1.4cqw] text-[1.15cqw] text-[#686874] dark:text-[#a1a1aa]"><span className="rounded-full bg-[#f5f5f7] px-[1.2cqw] py-[.5cqw] text-[#16161a] dark:bg-[#1f1f23] dark:text-[#f4f4f5]">All 72</span><span>Active 40</span><span>Trial 10</span><span>Paused 10</span></div>
        <div className="overflow-hidden rounded-[1.1cqw] border border-[#e8e8ec] dark:border-[#2d2d32]">
          <div className="grid grid-cols-[1.3fr_1fr_.7fr_.8fr_.6fr_.6fr] gap-[1cqw] bg-[#fafafb] px-[1.8cqw] py-[1.2cqw] text-[1cqw] font-medium text-[#686874] dark:bg-[#1c1c20] dark:text-[#a1a1aa]">
            <span>Customer</span><span>Company</span><span>Plan</span><span>Status</span><span>MRR</span><span>Health</span>
          </div>
          {rows.map((r) => (
            <div key={r[0]} className="grid grid-cols-[1.3fr_1fr_.7fr_.8fr_.6fr_.6fr] items-center gap-[1cqw] border-t border-[#e8e8ec] px-[1.8cqw] py-[1.25cqw] text-[1cqw] dark:border-[#2d2d32]">
              <span className="flex items-center gap-[.8cqw] font-medium"><span className="grid size-[2.4cqw] place-items-center rounded-full bg-[rgba(91,91,214,.13)] text-[.8cqw] font-semibold text-[rgb(91,91,214)]">{(r[0] ?? "").split(" ").map((x) => x[0] ?? "").join("")}</span>{r[0]}</span>
              <span className="text-[#686874] dark:text-[#a1a1aa]">{r[1]}</span><span className="text-[#686874] dark:text-[#a1a1aa]">{r[2]}</span>
              <span className="flex items-center gap-[.6cqw]"><span className="size-[.7cqw] rounded-full" style={{backgroundColor:dot[r[3] ?? ""] ?? "#71717a"}} />{r[3]}</span>
              <span className="tabular-nums">{r[4]}</span><span className="tabular-nums text-[#686874] dark:text-[#a1a1aa]">{r[5]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function DataflowTableCover() {
  const rows = [
    ["Mina Park", "Operations", "Program Manager", "Singapore", "Available", "#16A34A"],
    ["Leo Martins", "Engineering", "Frontend Engineer", "Berlin", "Available", "#16A34A"],
    ["Sara El-Amin", "Design", "Product Designer", "Dubai", "In a meeting", "#E7A23B"],
    ["Jonah Reed", "Sales", "Account Manager", "Toronto", "Out of office", "#E7A23B"],
    ["Priya Nanda", "Engineering", "Data Engineer", "Bangalore", "Available", "#16A34A"],
  ]
  return (
    <div className="flex size-full items-center justify-center bg-[#ECEDEF] p-[4cqw] text-[#111113] dark:bg-[#0A0A0B] dark:text-[#F4F4F5]">
      <div className="w-full rounded-[2.4cqw] border border-black/[0.06] bg-white p-[3cqw] shadow-[0_1px_2px_rgba(16,16,20,.05),0_18px_44px_-18px_rgba(16,16,20,.22)] dark:border-white/[0.08] dark:bg-[#171719] dark:shadow-[0_1px_2px_rgba(0,0,0,.45),0_24px_50px_-20px_rgba(0,0,0,.75)]">
        <div className="mb-[2.4cqw] flex items-start justify-between gap-[2cqw]">
          <div>
            <div className="text-[1.2cqw] font-medium text-[#6B6B74] dark:text-[#A1A1AA]">Data directory</div>
            <div className="mt-[.8cqw] text-[3.1cqw] leading-[1.05] font-normal tracking-[-0.03em]">Turn CSV data into<br />interactive tables</div>
          </div>
          <div className="flex gap-[1cqw] pt-[.4cqw]">
            <div className="h-[3.6cqw] w-[12cqw] rounded-[1cqw] bg-[#111113] dark:bg-[#F4F4F5]" />
            <div className="h-[3.6cqw] w-[3.6cqw] rounded-[1cqw] border border-[#DEDEE3] bg-white dark:border-[#34343A] dark:bg-[#141416]" />
          </div>
        </div>
        <div className="mb-[2cqw] flex gap-[1cqw]">
          <div className="h-[4cqw] flex-[1.35] rounded-[1cqw] border border-[#DEDEE3] bg-[#FCFCFC] dark:border-[#34343A] dark:bg-[#141416]" />
          <div className="h-[4cqw] flex-1 rounded-[1cqw] border border-[#DEDEE3] bg-[#FCFCFC] dark:border-[#34343A] dark:bg-[#141416]" />
          <div className="h-[4cqw] flex-1 rounded-[1cqw] border border-[#DEDEE3] bg-[#FCFCFC] dark:border-[#34343A] dark:bg-[#141416]" />
          <div className="h-[4cqw] flex-1 rounded-[1cqw] border border-[#DEDEE3] bg-[#FCFCFC] dark:border-[#34343A] dark:bg-[#141416]" />
        </div>
        <div className="overflow-hidden rounded-[1.3cqw] border border-[#ECECEF] dark:border-[#2A2A2E]">
          <div className="grid grid-cols-[1.25fr_.9fr_1.25fr_.85fr_.95fr] gap-[1cqw] bg-[#F7F7F8] px-[2cqw] py-[1.5cqw] text-[1.15cqw] font-semibold dark:bg-[#1D1D20]">
            <span>Member</span><span>Department</span><span>Position</span><span>Office</span><span>Availability</span>
          </div>
          {rows.map((row, i) => (
            <div key={row[0]} className="grid grid-cols-[1.25fr_.9fr_1.25fr_.85fr_.95fr] items-center gap-[1cqw] border-t border-[#ECECEF] px-[2cqw] py-[1.45cqw] text-[1.05cqw] dark:border-[#2A2A2E]" style={{ opacity: i === 4 ? 0.45 : 1 }}>
              <span className="truncate font-medium">{row[0]}</span>
              <span className="truncate text-[#61616A] dark:text-[#A1A1AA]">{row[1]}</span>
              <span className="truncate text-[#61616A] dark:text-[#A1A1AA]">{row[2]}</span>
              <span className="truncate text-[#61616A] dark:text-[#A1A1AA]">{row[3]}</span>
              <span className="flex items-center gap-[.7cqw] text-[#3F3F46] dark:text-[#D4D4D8]"><span className="size-[.85cqw] rounded-full" style={{ backgroundColor: row[5] }} />{row[4]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Catalog artwork has no interactive elements or independent scroll containers.
function TourCover() {
  return (
    <div className="flex size-full items-center justify-center bg-[#f2efec] dark:bg-[#1c1b1b]">
      <div className="relative w-[77%] overflow-hidden rounded-[2cqw] border border-black/10 bg-white shadow-[0_2cqw_5cqw_-1cqw_#37200f38] dark:border-white/10 dark:bg-zinc-800 dark:shadow-black/60">
        <div className="flex gap-[.6cqw] border-b border-black/10 p-[1cqw] dark:border-white/10">
          {["#ff625a", "#ffbd44", "#28c840"].map((color) => (
            <span
              key={color}
              className="size-[.9cqw] rounded-full"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <OrbitDashboard />
        {[
          [15, 21],
          [61, 37],
          [92, 30],
          [55, 75],
        ].map(([left, top]) => (
          <span
            key={left}
            style={{ left: left + "%", top: top + "%" }}
            className="absolute size-[2cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#fa5425] ring-[.9cqw] ring-orange-500/20"
          />
        ))}
      </div>
    </div>
  );
}

function AlpineCover() {
  return (
    <div className="flex size-full flex-col justify-end bg-[#dce8f2] text-[#132639] dark:bg-[#111933] dark:text-white">
      <div className="flex items-center justify-between px-[4cqw] pb-[2cqw]">
        <div className="text-[3.7cqw] font-semibold tracking-[-.06em]">
          Let’s build together.
        </div>
        <div className="flex gap-[2cqw] text-[1.55cqw] font-medium">
          <span>Explore</span>
          <span>Resources</span>
          <span>Community</span>
          <span>Support</span>
        </div>
      </div>
      <AlpinePanorama still />
    </div>
  );
}

function WordmarkFooterCover() {
  return (
    <div className="relative flex size-full flex-col justify-end overflow-hidden bg-[#241f19] font-sans text-[#f7f3ef]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-[#514538] opacity-[0.22] [container-type:size]"
      >
        <FooterEmblem className="w-[max(125cqw,125cqh)] max-w-none shrink-0" />
      </div>
      <div className="relative px-[4.5cqw] pt-[7cqw]">
        <div className="grid grid-cols-[1.15fr_.75fr_1.4fr] gap-[3cqw]">
          <div>
            <p className="mb-[2.2cqw] text-[1.15cqw] leading-[1.5] tracking-[0.01em] text-[#f7f3ef]/70">
              Contact
            </p>
            <div className="text-[1.25cqw] leading-[1.25]">
              <p>DavinciUI</p>
              <p>Open source UI library</p>
              <p>React and Tailwind CSS</p>
              <p>sorkhademanthan@gmail.com</p>
              <p>davinciui.com</p>
              <div className="h-[1.25em]" />
              <p>Registry: @davinciui</p>
              <p>License: MIT</p>
            </div>
          </div>
          <div>
            <p className="mb-[2.2cqw] text-[1.15cqw] leading-[1.5] tracking-[0.01em] text-[#f7f3ef]/70">
              Explore
            </p>
            <div className="font-serif text-[2.9cqw] leading-[1.18]">
              <p>Components</p>
              <p>Blocks</p>
              <p>Documentation</p>
              <p>Guides</p>
              <p>About</p>
            </div>
          </div>
          <div>
            <p className="mb-[2.2cqw] text-[1.15cqw] leading-[1.5] tracking-[0.01em] text-[#f7f3ef]/70">
              Newsletter
            </p>
            <p className="text-[1.25cqw] leading-[1.25]">
              Sign-up for our newsletter
            </p>
            <div className="relative mt-[1.6cqw] flex h-[5cqw] items-center justify-between rounded-full bg-[#514538] pr-[.55cqw] pl-[1.8cqw] text-[1.25cqw] text-[#f7f3ef]/55">
              Email
              <span className="flex h-[4cqw] items-center gap-[.6cqw] rounded-full bg-[#241f19] px-[1.4cqw] text-[1.15cqw] font-medium text-[#f7f3ef]">
                Sign-up
                <span aria-hidden="true">→</span>
              </span>
            </div>
            <p className="mt-[1.4cqw] text-[.95cqw] leading-[1.15] text-[#f7f3ef]/75">
              By subscribing to the newsletter, you agree to our{" "}
              <span className="underline underline-offset-2">
                privacy policy
              </span>
              .
            </p>
            <div className="mt-[3.6cqw] flex items-center gap-[1.4cqw]">
              <span className="inline-grid h-[4.6cqw] w-[4.6cqw] place-items-center border border-current text-[#f7f3ef]">
                <span className="flex flex-col items-center gap-[.3cqw] leading-none">
                  <FooterEmblem className="size-[1.45cqw]" />
                  <span className="text-[.75cqw] font-semibold tracking-[0.08em]">
                    MIT
                  </span>
                </span>
              </span>
              <span className="inline-flex items-center gap-[.55cqw] leading-none">
                <span className="text-[2.5cqw] font-semibold leading-none tracking-[-0.05em]">
                  shadcn
                </span>
                <span className="max-w-[5.4cqw] text-[.75cqw] leading-[1.15]">
                  registry
                </span>
              </span>
            </div>
          </div>
        </div>
        <div className="mt-[5cqw]">
          <FooterWordmark wordmark="DavinciUI" />
        </div>
      </div>
      <div className="relative flex items-center justify-between px-[4.5cqw] py-[3.4cqw] text-[1.2cqw] leading-[1.15]">
        <span>© 2026 DavinciUI</span>
        <span>Privacy Policy</span>
        <span>Back to top</span>
        <span>Built by Manthan Sorkhade</span>
      </div>
    </div>
  );
}

function Faq01Cover() {
  const rows = [
    { question: "Do you offer any discounts for annual subscriptions?", open: false },
    { question: "What is the difference between components and blocks?", open: true, answer: "Components are reusable pieces. Blocks are complete page sections you can drop in." },
    { question: "Is there a free trial available?", open: false },
    { question: "How are blocks priced?", open: false },
  ];
  return (
    <div className="flex size-full flex-col justify-center overflow-hidden bg-[#fafafa] px-[7cqw] py-[4cqw] text-[#141416] dark:bg-[#0b0b0c] dark:text-[#f4f4f5]">
      <div className="mb-[2.4cqw] text-[3.2cqw] font-medium leading-[1.2] tracking-[-0.045em]">
        Frequently asked questions
      </div>
      <div className="space-y-[1.2cqw]">
        {rows.map((row) => (
          <div
            key={row.question}
            className="rounded-[1.6cqw] border border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-white/[0.035]"
          >
            <div className="flex items-start gap-[.9cqw] p-[1.6cqw]">
              <ChevronRight
                className={`mt-[.25cqw] size-[1.5cqw] shrink-0 ${row.open ? "rotate-90" : ""}`}
              />
              <span className="text-[1.3cqw] font-normal leading-[1.35]">
                {row.question}
              </span>
            </div>
            {row.open && row.answer && (
              <p className="pb-[1.6cqw] pl-[4cqw] pr-[1.6cqw] text-[1.2cqw] leading-[1.45] text-black/55 dark:text-white/55">
                {row.answer}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export const covers = {
  "csv-data-pro": CsvDataProCover,
  "dataflow-table": DataflowTableCover,
  "alpine-footer": AlpineCover,
  "wordmark-footer": WordmarkFooterCover,
  "product-tour-01": TourCover,
  "pricing-01": PricingCover,
  "pricing-02": () => <PricingCover billing />,
  "focus-deck": FocusDeckCover,
  "faq-01": Faq01Cover,
} satisfies Record<BlockIndexName, React.ComponentType>;
