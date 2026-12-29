"use client";

import { useId, useState } from "react";
import { ChevronRight } from "lucide-react";

export type FaqItem = {
  question: string;
  answer: string;
};

export const faqItems: FaqItem[] = [
  {
    question: "Is there a free trial available?",
    answer:
      "The whole library is free, so there is no trial to start or expire. Install any component or block, keep the source in your project, and use it for as long as you like.",
  },
  {
    question: "What is the difference between components and blocks?",
    answer:
      "Components are focused, reusable pieces such as buttons, text effects, and carousels. Blocks are complete page sections like pricing tables, footers, and dashboards that combine several components into a ready-to-use layout.",
  },
  {
    question: "What does “free and open source” mean?",
    answer:
      "Every component and block ships with its source under the MIT License. You can read it, copy it, change it, and ship it in personal or commercial projects without paying for a license.",
  },
  {
    question: "Can I use DavinciUI in commercial projects?",
    answer:
      "Yes. The MIT License lets you use components and blocks in personal, client, and commercial products, including closed-source applications. Attribution is appreciated but not required.",
  },
  {
    question:
      "Can I install a component with the shadcn CLI instead of copying it manually?",
    answer:
      "Yes. Every component and block is published to the DavinciUI registry, so pnpm dlx shadcn@latest add @davinciui/<name> adds the files and dependencies for you. Copying the source from the docs works too.",
  },
  {
    question: "Is dark mode included on the Free plan?",
    answer:
      "Yes. Components and blocks support light and dark mode through CSS variables, and they follow the theme of the page they are mounted in. There is no paid tier for theming.",
  },
  {
    question: "Is there a plan between Free and Pro?",
    answer:
      "No. There are no plans at all — only free, open-source components and blocks. If you want to support the project, you can sponsor it on GitHub or share it with other builders.",
  },
];

export default function Faq01({
  items = faqItems,
  title = "Frequently asked questions",
  defaultOpen = [],
  allowMultiple = true,
  className = "",
}: {
  items?: readonly FaqItem[];
  title?: string;
  defaultOpen?: readonly number[];
  allowMultiple?: boolean;
  className?: string;
} = {}) {
  const baseId = useId();
  const [open, setOpen] = useState<number[]>(() =>
    defaultOpen.filter((index) => index >= 0 && index < items.length),
  );

  function toggle(index: number) {
    setOpen((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : allowMultiple
          ? [...current, index]
          : [index],
    );
  }

  return (
    <div className={`@container ${className}`}>
      <section className="bg-background px-4 py-10 text-foreground @min-[640px]:px-6 @min-[1024px]:px-8 @min-[1024px]:py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-8 text-3xl font-medium leading-[1.3] tracking-[-0.045em] @min-[640px]:text-[2.25rem]">
            {title}
          </h2>

          <div>
            {items.map((item, index) => {
              const isOpen = open.includes(index);
              const triggerId = `${baseId}-trigger-${index}`;
              const panelId = `${baseId}-panel-${index}`;

              return (
                <div
                  key={item.question}
                  className="mb-4 rounded-2xl border border-border bg-muted/30 transition-colors duration-200 ease-in-out last:mb-0 hover:bg-muted/60"
                >
                  <h3 className="flex flex-row">
                    <button
                      type="button"
                      id={triggerId}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggle(index)}
                      className="group flex w-full items-start rounded-2xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <ChevronRight
                        aria-hidden="true"
                        className={`mt-[5px] mr-2 size-3.5 shrink-0 text-foreground transition-transform duration-300 ease-in-out motion-reduce:transition-none ${
                          isOpen ? "rotate-90" : ""
                        }`}
                      />
                      <span className="text-base font-normal leading-6 text-foreground">
                        {item.question}
                      </span>
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    aria-hidden={!isOpen}
                    inert={!isOpen}
                    className="grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none"
                    style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
                  >
                    <div className="overflow-hidden">
                      <p
                        className={`pb-4 pl-10 pr-4 text-base leading-7 text-muted-foreground transition-opacity duration-300 ease-in-out motion-reduce:transition-none ${
                          isOpen ? "opacity-100" : "opacity-0"
                        }`}
                      >
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
