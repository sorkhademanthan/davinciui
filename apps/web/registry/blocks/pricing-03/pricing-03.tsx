"use client";

import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Check, ChevronDown, Info, Minus } from "lucide-react";
import {
  comparisonPlans,
  featureGroups,
  type ComparisonFeature,
  type ComparisonGroup,
  type ComparisonPlan,
  type ComparisonValue,
  type PricingComparisonVariant,
} from "./pricing-03-data";

export { comparisonPlans, featureGroups };
export type {
  ComparisonFeature,
  ComparisonGroup,
  ComparisonPlan,
  ComparisonValue,
  PricingComparisonVariant,
};

function normalizedValue(value: ComparisonValue | undefined) {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") return `text:${value.trim().toLowerCase()}`;
  return "false";
}

function featureDiffers(feature: ComparisonFeature, planCount: number) {
  if (planCount < 2) return true;
  const first = normalizedValue(feature.values[0]);
  for (let index = 1; index < planCount; index += 1) {
    if (normalizedValue(feature.values[index]) !== first) return true;
  }
  return false;
}

function groupKey(group: ComparisonGroup) {
  return group.id ?? group.name;
}

function tint(strength: number): CSSProperties {
  return {
    backgroundColor: `color-mix(in oklab, var(--foreground) ${strength}%, var(--card))`,
  };
}

function ComparisonValueCell({
  value,
  planName,
}: {
  value: ComparisonValue;
  planName: string;
}) {
  if (typeof value === "boolean") {
    return value ? (
      <span className="inline-flex items-center text-foreground">
        <Check className="size-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">Included in {planName}</span>
      </span>
    ) : (
      <span className="inline-flex items-center text-muted-foreground">
        <Minus className="size-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">Not included in {planName}</span>
      </span>
    );
  }
  return (
    <span className="text-sm leading-5 text-foreground/80">
      {value || "—"}
    </span>
  );
}

function FeatureInfo({
  name,
  description,
}: {
  name: string;
  description: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const pointerTypeRef = useRef("mouse");
  const tooltipId = `${useId().replace(/:/g, "")}-tooltip`;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <span ref={wrapperRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={`About ${name}`}
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        onPointerDown={(event) => {
          pointerTypeRef.current = event.pointerType || "mouse";
        }}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setOpen(false);
        }}
        onFocus={(event) => {
          if (
            pointerTypeRef.current !== "touch" &&
            pointerTypeRef.current !== "pen" &&
            event.currentTarget.matches(":focus-visible")
          ) {
            setOpen(true);
          }
        }}
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          if (event.detail === 0) {
            setOpen((value) => !value);
            return;
          }
          setOpen((value) =>
            pointerTypeRef.current === "mouse" ? true : !value,
          );
        }}
        className="-my-0.5 inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </button>
      {open ? (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute bottom-full left-0 z-40 mb-2 w-56 max-w-[min(14rem,70vw)] rounded-xl border border-line bg-popover px-3 py-2 text-left text-xs leading-5 font-normal text-popover-foreground shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)]"
        >
          {description}
        </span>
      ) : null}
    </span>
  );
}

export default function Pricing03({
  plans = comparisonPlans,
  groups = featureGroups,
  variant = "expanded",
  title = "Every feature, side by side.",
  description = "Compare what each plan includes, see where they differ, and pick the tier that fits your team.",
  eyebrow = "Pricing",
  defaultDifferencesOnly = false,
  defaultCollapsedGroups = [],
  footnote = "Prices in USD. Switch or cancel at any time.",
}: {
  plans?: readonly ComparisonPlan[];
  groups?: readonly ComparisonGroup[];
  variant?: PricingComparisonVariant;
  title?: string;
  description?: string;
  eyebrow?: string;
  defaultDifferencesOnly?: boolean;
  defaultCollapsedGroups?: readonly string[];
  footnote?: string;
} = {}) {
  const [differencesOnly, setDifferencesOnly] = useState(
    defaultDifferencesOnly,
  );
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(defaultCollapsedGroups),
  );
  const [activePlan, setActivePlan] = useState(() => {
    const featuredIndex = plans.findIndex((plan) => plan.featured);
    return featuredIndex >= 0 ? featuredIndex : 0;
  });
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId().replace(/:/g, "");

  const totalFeatureCount = useMemo(
    () => groups.reduce((count, group) => count + group.features.length, 0),
    [groups],
  );

  const differenceCount = useMemo(
    () =>
      groups.reduce(
        (count, group) =>
          count +
          group.features.filter((feature) => featureDiffers(feature, plans.length))
            .length,
        0,
      ),
    [groups, plans.length],
  );

  const visibleGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          group,
          features: differencesOnly
            ? group.features.filter((feature) =>
                featureDiffers(feature, plans.length),
              )
            : group.features,
        }))
        .filter((entry) => entry.features.length > 0),
    [differencesOnly, groups, plans.length],
  );

  const selectedPlanIndex =
    plans.length === 0 ? 0 : Math.min(activePlan, plans.length - 1);
  const selectedPlan = plans[selectedPlanIndex];

  const summary = differencesOnly
    ? `${differenceCount} of ${totalFeatureCount} ${
        totalFeatureCount === 1 ? "feature differs" : "features differ"
      }`
    : `${totalFeatureCount} ${
        totalFeatureCount === 1 ? "feature" : "features"
      } across ${groups.length} ${groups.length === 1 ? "group" : "groups"}`;

  function toggleGroup(key: string) {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleTabKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % plans.length;
    if (event.key === "ArrowLeft")
      next = (index - 1 + plans.length) % plans.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = plans.length - 1;
    setActivePlan(next);
    tabRefs.current[next]?.focus();
  }

  function groupCount(
    features: readonly ComparisonFeature[],
    allFeatures: readonly ComparisonFeature[],
  ) {
    return differencesOnly && features.length !== allFeatures.length
      ? `${features.length} of ${allFeatures.length}`
      : `${features.length}`;
  }

  return (
    <div className="@container bg-background text-foreground">
      <section className="bg-background px-4 py-10 text-foreground @min-[640px]:px-6 @min-[1024px]:px-8 @min-[1024px]:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-6 @min-[768px]:grid-cols-12 @min-[768px]:items-end">
            <div className="@min-[768px]:col-span-6">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                {eyebrow}
              </p>
              <h2 className="mt-3 max-w-lg text-3xl font-medium leading-tight tracking-[-0.04em] @min-[640px]:text-4xl">
                {title}
              </h2>
            </div>
            {description ? (
              <p className="max-w-md text-sm leading-6 text-muted-foreground @min-[768px]:col-span-5 @min-[768px]:col-start-8">
                {description}
              </p>
            ) : null}
          </div>

          <div className="mt-10 overflow-clip rounded-2xl border border-line bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            {plans.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-muted-foreground">
                Add at least one plan to compare.
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-3 border-b border-line px-4 py-3 @min-[560px]:flex-row @min-[560px]:items-center @min-[560px]:justify-between">
                  <p
                    aria-live="polite"
                    className="text-xs leading-5 text-muted-foreground"
                  >
                    {summary}
                  </p>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={differencesOnly}
                    onClick={() => setDifferencesOnly((value) => !value)}
                    className="inline-flex shrink-0 items-center gap-2.5 self-start rounded-full border border-line bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @min-[560px]:self-auto"
                  >
                    <span>Show differences only</span>
                    <span
                      aria-hidden="true"
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        differencesOnly ? "bg-foreground" : "bg-foreground/15"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-background shadow-sm transition-transform ${
                          differencesOnly ? "translate-x-4" : ""
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {visibleGroups.length === 0 ? (
                  <div className="flex flex-col items-center px-6 py-14 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No differences to show
                    </p>
                    <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
                      All plans include the same features. Turn off the filter
                      to compare everything.
                    </p>
                    <button
                      type="button"
                      onClick={() => setDifferencesOnly(false)}
                      className="mt-4 inline-flex h-9 items-center rounded-lg border border-line bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Show all features
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="hidden @min-[720px]:block">
                      <table className="w-full table-fixed border-separate border-spacing-0 text-left">
                        <caption className="sr-only">{title}</caption>
                        <thead>
                          <tr>
                            <th
                              scope="col"
                              className="sticky top-0 z-20 w-[38%] border-b border-line px-4 py-4 align-bottom"
                              style={{ backgroundColor: "var(--card)" }}
                            >
                              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                                Compare plans
                              </span>
                              <p className="mt-1 text-sm font-medium text-foreground">
                                Features
                              </p>
                            </th>
                            {plans.map((plan, index) => {
                              const headerStyle: CSSProperties = plan.featured
                                ? tint(5)
                                : { backgroundColor: "var(--card)" };
                              return (
                                <th
                                  key={`${plan.name}-${index}`}
                                  scope="col"
                                  className={`sticky top-0 z-20 border-b border-line px-3 align-bottom font-normal ${
                                    variant === "expanded" ? "py-4" : "py-3"
                                  }`}
                                  style={headerStyle}
                                >
                                  <div className="flex min-w-0 flex-col items-start gap-1.5">
                                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                      <span className="truncate text-sm font-medium text-foreground">
                                        {plan.name}
                                      </span>
                                      {plan.badge ? (
                                        <span className="shrink-0 rounded-full bg-foreground px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-background">
                                          {plan.badge}
                                        </span>
                                      ) : null}
                                    </div>
                                    <div className="flex items-baseline gap-1">
                                      <span
                                        className={`font-medium leading-none tracking-[-0.04em] text-foreground ${
                                          variant === "expanded"
                                            ? "text-3xl"
                                            : "text-2xl"
                                        }`}
                                      >
                                        {plan.price}
                                      </span>
                                      {plan.cadence ? (
                                        <span className="text-xs text-muted-foreground">
                                          {plan.cadence}
                                        </span>
                                      ) : null}
                                    </div>
                                    {variant === "expanded" && plan.tagline ? (
                                      <p className="text-xs leading-5 font-normal text-muted-foreground">
                                        {plan.tagline}
                                      </p>
                                    ) : null}
                                    {plan.cta ? (
                                      <a
                                        href={plan.href ?? "#"}
                                        className={`mt-2 inline-flex h-9 w-full items-center justify-center rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                          plan.featured
                                            ? "bg-foreground text-background hover:opacity-90"
                                            : "border border-line bg-background text-foreground hover:bg-muted"
                                        }`}
                                      >
                                        {plan.cta}
                                      </a>
                                    ) : null}
                                  </div>
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        {visibleGroups.map(
                          ({ group, features }, groupIndex) => {
                            const key = groupKey(group);
                            const collapsed = collapsedGroups.has(key);
                            const rowsId = `${baseId}-desktop-${groupIndex}`;
                            return (
                              <Fragment key={key}>
                                <tbody>
                                  <tr>
                                    <th
                                      colSpan={plans.length + 1}
                                      scope="colgroup"
                                      className={`bg-muted/40 px-0 text-left ${
                                        groupIndex === 0
                                          ? ""
                                          : "border-t border-line"
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        aria-expanded={!collapsed}
                                        aria-controls={rowsId}
                                        onClick={() => toggleGroup(key)}
                                        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                                      >
                                        <ChevronDown
                                          className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                                            collapsed ? "-rotate-90" : ""
                                          }`}
                                          aria-hidden="true"
                                        />
                                        <span>{group.name}</span>
                                        <span className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">
                                          {groupCount(features, group.features)}
                                        </span>
                                      </button>
                                      {variant === "expanded" &&
                                      group.description &&
                                      !collapsed ? (
                                        <p className="px-4 pb-3 pl-10 text-xs leading-5 text-muted-foreground">
                                          {group.description}
                                        </p>
                                      ) : null}
                                    </th>
                                  </tr>
                                </tbody>
                                <tbody id={rowsId} hidden={collapsed}>
                                  {features.map((feature) => (
                                    <tr key={feature.name}>
                                      <th
                                        scope="row"
                                        className="border-t border-line px-4 py-3 text-left align-top font-normal"
                                      >
                                        <span className="flex items-start gap-1.5">
                                          <span className="text-sm leading-5 text-foreground">
                                            {feature.name}
                                          </span>
                                          {feature.description ? (
                                            <FeatureInfo
                                              name={feature.name}
                                              description={feature.description}
                                            />
                                          ) : null}
                                        </span>
                                      </th>
                                      {plans.map((plan, planIndex) => (
                                        <td
                                          key={`${plan.name}-${planIndex}`}
                                          className="border-t border-line px-3 py-3 align-top"
                                          style={
                                            plan.featured
                                              ? tint(2.5)
                                              : undefined
                                          }
                                        >
                                          <ComparisonValueCell
                                            value={
                                              feature.values[planIndex] ?? false
                                            }
                                            planName={plan.name}
                                          />
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </Fragment>
                            );
                          },
                        )}
                      </table>
                    </div>

                    <div className="@min-[720px]:hidden">
                      <div
                        role="tablist"
                        aria-label="Compare a plan"
                        className="sticky top-0 z-20 flex gap-1 border-b border-line bg-card p-2"
                      >
                        {plans.map((plan, index) => {
                          const selected = index === selectedPlanIndex;
                          return (
                            <button
                              key={`${plan.name}-${index}`}
                              ref={(element) => {
                                tabRefs.current[index] = element;
                              }}
                              id={`${baseId}-tab-${index}`}
                              type="button"
                              role="tab"
                              aria-selected={selected}
                              aria-controls={`${baseId}-panel`}
                              tabIndex={selected ? 0 : -1}
                              onClick={() => setActivePlan(index)}
                              onKeyDown={(event) =>
                                handleTabKeyDown(event, index)
                              }
                              className={`flex min-w-0 flex-1 flex-col items-start rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                selected
                                  ? "bg-foreground text-background"
                                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
                              }`}
                            >
                              <span className="flex w-full min-w-0 items-center gap-1">
                                <span className="truncate text-xs font-medium">
                                  {plan.name}
                                </span>
                                {plan.badge ? (
                                  <span
                                    aria-hidden="true"
                                    className={`ml-auto size-1.5 shrink-0 rounded-full ${
                                      selected
                                        ? "bg-background"
                                        : "bg-foreground"
                                    }`}
                                  />
                                ) : null}
                              </span>
                              <span
                                className={`mt-0.5 flex items-baseline gap-1 ${
                                  selected
                                    ? "text-background/75"
                                    : "text-muted-foreground"
                                }`}
                              >
                                <span className="text-sm font-medium leading-none">
                                  {plan.price}
                                </span>
                                {plan.cadence ? (
                                  <span className="text-[10px] leading-none">
                                    {plan.cadence}
                                  </span>
                                ) : null}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div
                        role="tabpanel"
                        id={`${baseId}-panel`}
                        aria-labelledby={`${baseId}-tab-${selectedPlanIndex}`}
                      >
                        {selectedPlan ? (
                          <div className="border-b border-line px-4 py-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-base font-medium text-foreground">
                                {selectedPlan.name}
                              </p>
                              {selectedPlan.badge ? (
                                <span className="rounded-full bg-foreground px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-background">
                                  {selectedPlan.badge}
                                </span>
                              ) : null}
                            </div>
                            {variant === "expanded" &&
                            selectedPlan.tagline ? (
                              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                                {selectedPlan.tagline}
                              </p>
                            ) : null}
                            {selectedPlan.cta ? (
                              <a
                                href={selectedPlan.href ?? "#"}
                                className={`mt-3 inline-flex h-9 w-full items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                  selectedPlan.featured
                                    ? "bg-foreground text-background hover:opacity-90"
                                    : "border border-line bg-background text-foreground hover:bg-muted"
                                }`}
                              >
                                {selectedPlan.cta}
                              </a>
                            ) : null}
                          </div>
                        ) : null}

                        {visibleGroups.map(
                          ({ group, features }, groupIndex) => {
                            const key = groupKey(group);
                            const collapsed = collapsedGroups.has(key);
                            const rowsId = `${baseId}-mobile-${groupIndex}`;
                            return (
                              <div
                                key={key}
                                className={
                                  groupIndex === 0
                                    ? ""
                                    : "border-t border-line"
                                }
                              >
                                <button
                                  type="button"
                                  aria-expanded={!collapsed}
                                  aria-controls={rowsId}
                                  onClick={() => toggleGroup(key)}
                                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                                >
                                  <ChevronDown
                                    className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                                      collapsed ? "-rotate-90" : ""
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span>{group.name}</span>
                                  <span className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">
                                    {groupCount(features, group.features)}
                                  </span>
                                </button>
                                {variant === "expanded" &&
                                group.description &&
                                !collapsed ? (
                                  <p className="-mt-1 px-4 pb-3 pl-10 text-xs leading-5 text-muted-foreground">
                                    {group.description}
                                  </p>
                                ) : null}
                                <ul
                                  id={rowsId}
                                  hidden={collapsed}
                                  className="border-t border-line"
                                >
                                  {features.map((feature) => (
                                    <li
                                      key={feature.name}
                                      className="flex items-start justify-between gap-4 border-t border-line px-4 py-3 first:border-t-0"
                                    >
                                      <span className="flex min-w-0 items-start gap-1.5">
                                        <span className="text-sm leading-5 text-foreground">
                                          {feature.name}
                                        </span>
                                        {feature.description ? (
                                          <FeatureInfo
                                            name={feature.name}
                                            description={feature.description}
                                          />
                                        ) : null}
                                      </span>
                                      <span className="flex shrink-0 items-center justify-end pt-0.5">
                                        <ComparisonValueCell
                                          value={
                                            feature.values[selectedPlanIndex] ??
                                            false
                                          }
                                          planName={
                                            selectedPlan?.name ?? "this plan"
                                          }
                                        />
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            );
                          },
                        )}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {footnote ? (
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              {footnote}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
