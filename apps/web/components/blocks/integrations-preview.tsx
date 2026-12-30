"use client";

import { useEffect, useState } from "react";

import {
  Integrations01,
  defaultIntegrations,
  type IntegrationsVariant,
} from "@/registry/blocks/integrations-01/integrations-01";

export function IntegrationsPreview({
  variant: initialVariant = "default",
  readQuery = false,
}: {
  variant?: IntegrationsVariant;
  readQuery?: boolean;
}) {
  const [variant, setVariant] = useState<IntegrationsVariant>(initialVariant);

  useEffect(() => {
    setVariant(initialVariant);
  }, [initialVariant]);

  useEffect(() => {
    if (!readQuery) return;
    const requested = new URLSearchParams(window.location.search).get(
      "variant",
    );
    setVariant(requested === "monochrome" ? "monochrome" : "default");
  }, [readQuery]);

  return (
    <Integrations01 integrations={defaultIntegrations} variant={variant} />
  );
}
