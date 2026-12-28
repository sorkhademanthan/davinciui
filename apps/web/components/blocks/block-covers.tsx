import { FocusDeckCover } from "@/registry/blocks/focus-deck/focus-deck";
import { AlpinePanorama } from "@/registry/blocks/alpine-footer/alpine-footer";
import {
  FooterEmblem,
  FooterWordmark,
} from "@/registry/blocks/wordmark-footer/wordmark-footer";
import { OrbitDashboard } from "@/registry/blocks/product-tour-01/orbit-dashboard";
import { PricingCover } from "./pricing-cover";
import type { BlockIndexName } from "@/registry/generated/block-index";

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

export const covers = {
  "alpine-footer": AlpineCover,
  "wordmark-footer": WordmarkFooterCover,
  "product-tour-01": TourCover,
  "pricing-01": PricingCover,
  "pricing-02": () => <PricingCover billing />,
  "focus-deck": FocusDeckCover,
} satisfies Record<BlockIndexName, React.ComponentType>;
