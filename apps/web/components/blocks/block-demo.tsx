import {
  blockIndex,
  type BlockIndexName,
} from "@/registry/generated/block-index";
import { cardPlans } from "@/registry/blocks/pricing-01/pricing-01";
import { comparisonPlans } from "@/registry/blocks/pricing-03/pricing-03-data";
import { BillingDemo } from "./billing-demo";

// Give the examples useful destinations without shipping site URLs in the registry.
export function BlockDemo({
  name,
  detailPath = "",
}: {
  name: BlockIndexName;
  detailPath?: string;
}) {
  const customization = detailPath + "#customization";
  if (name === "pricing-01") {
    const Pricing = blockIndex[name].component;
    return (
      <Pricing
        plans={cardPlans.map((plan) => ({ ...plan, href: customization }))}
      />
    );
  }
  if (name === "pricing-02") return <BillingDemo href={customization} />;
  if (name === "pricing-03") {
    const Pricing = blockIndex[name].component;
    return (
      <Pricing
        plans={comparisonPlans.map((plan) => ({
          ...plan,
          href: customization,
        }))}
      />
    );
  }
  const Component = blockIndex[name].component;
  return <Component />;
}
