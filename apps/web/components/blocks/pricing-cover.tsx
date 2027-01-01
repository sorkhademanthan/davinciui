"use client";

import { Check, ArrowRight, Minus } from "lucide-react";
import { cardPlans } from "@/registry/blocks/pricing-01/pricing-01";
import { billingPlans } from "@/registry/blocks/pricing-02/pricing-02";

export function ComparisonCover() {
  const rows: [string, string | boolean, string | boolean, string | boolean][] =
    [
      ["Active projects", "3 projects", "Unlimited", "Unlimited"],
      ["Custom domains", false, true, true],
      ["Funnel reports", false, true, true],
      ["Data export", "CSV", "CSV & API", "CSV & API"],
      ["Single sign-on", false, false, true],
    ];
  const value = (cell: string | boolean) =>
    typeof cell === "boolean" ? (
      cell ? (
        <Check className="size-[1.4cqw]" strokeWidth={2.4} />
      ) : (
        <Minus className="size-[1.4cqw] text-muted-foreground" />
      )
    ) : (
      <span className="whitespace-nowrap">{cell}</span>
    );
  return (
    <div className="flex size-full flex-col justify-center gap-[2cqw] bg-[#f5f5f6] px-[5cqw] text-left text-[1.35cqw] leading-tight tracking-tight dark:bg-[#141415]">
      <div className="flex items-center justify-between gap-[2cqw]">
        <span className="text-[3.2cqw] font-semibold tracking-[-.05em]">
          Every feature, side by side.
        </span>
        <span className="flex shrink-0 items-center gap-[.8cqw] rounded-full border border-line bg-background px-[.5cqw] py-[.4cqw] pr-[1.3cqw] text-[1.3cqw]">
          <span className="size-[1.6cqw] rounded-full bg-foreground" />
          Differences only
        </span>
      </div>
      <div className="rounded-[1.8cqw] border border-black/[.08] bg-white p-[1.7cqw] shadow-sm dark:border-white/10 dark:bg-[#212122]">
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-[1.5fr_1fr_1fr_1fr] gap-x-[1cqw]"
          >
            <span className="col-start-3 rounded-[.9cqw] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)]" />
          </div>
          <div className="relative z-10 grid grid-cols-[1.5fr_1fr_1fr_1fr] gap-x-[1cqw] pb-[1.1cqw] text-[1.1cqw] font-medium text-muted-foreground">
            <span>Features</span>
            <span className="text-center">Starter · $0</span>
            <span className="flex items-center justify-center gap-[.6cqw] text-foreground">
              Studio · $32
              <span className="rounded-full bg-foreground px-[.7cqw] py-[.25cqw] text-[.85cqw] text-background">
                Popular
              </span>
            </span>
            <span className="text-center">Scale · $96</span>
          </div>
          <div className="relative z-10">
            {rows.map(([label, starter, studio, scale]) => (
              <div
                key={label}
                className="grid grid-cols-[1.5fr_1fr_1fr_1fr] items-center gap-x-[1cqw] border-t border-line py-[.85cqw] text-[1.15cqw]"
              >
                <span>{label}</span>
                <span className="flex justify-center">{value(starter)}</span>
                <span className="flex justify-center">{value(studio)}</span>
                <span className="flex justify-center">{value(scale)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PricingCover({ billing = false }: { billing?: boolean }) {
  const plans = billing
    ? billingPlans.map((plan) => ({
        ...plan,
        highlighted: plan.featured,
        price: "$" + plan.monthlyPrice,
      }))
    : cardPlans.map((plan) => ({ ...plan, cta: "Choose " + plan.name }));
  return (
    <div className="flex size-full flex-col justify-center gap-[2.2cqw] bg-[#f5f5f6] px-[5cqw] text-left text-[1.55cqw] leading-tight tracking-tight dark:bg-[#141415]">
      <div className="flex items-center justify-between">
        <span className="text-[3.45cqw] font-semibold tracking-[-.05em]">
          {billing
            ? "Start small. Keep room to grow."
            : "A plan for every stage."}
        </span>
        {billing ? (
          <span className="flex items-center gap-[1cqw] rounded-full border border-line bg-background p-[.35cqw] pr-[1.2cqw] text-[1.35cqw]">
            <span className="rounded-full bg-foreground px-[1.2cqw] py-[.65cqw] text-background">
              Monthly
            </span>{" "}
            Yearly · save 20%
          </span>
        ) : (
          <span className="font-mono text-[1.4cqw] tracking-widest text-muted-foreground">
            PRICING
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-[1.4cqw]">
        {plans.map((plan) => {
          const popular = plan.highlighted;
          const action = (
            <div
              className={`flex items-center justify-center gap-[.75cqw] border border-line py-[1.2cqw] font-medium ${billing ? "rounded-[.9cqw]" : "rounded-full"} ${!billing || popular ? "bg-foreground text-background" : "bg-background"}`}
            >
              {plan.cta}
              <ArrowRight className="size-[1.5cqw]" />
            </div>
          );
          return (
            <div
              key={plan.name}
              className="rounded-[2cqw] border border-black/[.08] bg-white p-[2.2cqw] shadow-sm dark:border-white/10 dark:bg-[#212122]"
            >
              <div className="flex items-center justify-between font-medium">
                <span className="text-[1.95cqw]">{plan.name}</span>
                {popular && !billing && (
                  <span className="rounded-full bg-foreground px-[1.1cqw] py-[.4cqw] text-[1.25cqw] text-background">
                    Popular
                  </span>
                )}
              </div>
              <div className="mb-[2cqw] mt-[.8cqw] flex items-baseline gap-[.65cqw]">
                <span className="text-[5cqw] font-semibold tracking-[-.055em]">
                  {plan.price}
                </span>
                <span className="text-muted-foreground">/month</span>
              </div>
              {billing && action}
              <div
                className={`space-y-[1.35cqw] text-muted-foreground ${billing ? "mt-[2.1cqw]" : "mb-[2.4cqw]"}`}
              >
                {plan.features.slice(0, 3).map((feature) => (
                  <div
                    className="flex items-center gap-[.8cqw] whitespace-nowrap"
                    key={feature}
                  >
                    <Check className="size-[1.65cqw] shrink-0" />
                    {feature}
                  </div>
                ))}
              </div>
              {!billing && action}
            </div>
          );
        })}
      </div>
    </div>
  );
}
