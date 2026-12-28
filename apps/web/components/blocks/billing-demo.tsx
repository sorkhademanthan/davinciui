"use client";

import Pricing02, {
  billingPlans,
} from "@/registry/blocks/pricing-02/pricing-02";

export function BillingDemo({ href }: { href: string }) {
  return (
    <Pricing02
      plans={billingPlans.map((plan) => ({
        ...plan,
        monthlyHref: href,
        yearlyHref: href,
      }))}
    />
  );
}
