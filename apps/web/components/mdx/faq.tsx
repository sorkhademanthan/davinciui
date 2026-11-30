import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

export type FaqItemProps = {
  question: string;
  children: ReactNode;
};

function nodeToText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return nodeToText(node.props.children);
  }
  return "";
}

export function FaqItem({ question, children }: FaqItemProps) {
  return (
    <details className="group px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <span>{question}</span>
        <span
          aria-hidden="true"
          className="text-muted-foreground transition-transform group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="mt-2 text-sm leading-6 text-muted-foreground">
        {children}
      </div>
    </details>
  );
}

/**
 * Visible FAQ block plus FAQPage structured data. Answers are written as
 * plain-text children so the same copy is what people read and what search
 * engines parse.
 */
export function Faq({
  title = "Frequently asked questions",
  className,
  children,
}: {
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  const items = Children.toArray(children).filter(isValidElement) as Array<
    ReactElement<FaqItemProps>
  >;
  if (items.length === 0) return null;

  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.props.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: nodeToText(item.props.children).replace(/\s+/g, " ").trim(),
      },
    })),
  };

  return (
    <section className={cn("docs-faq not-prose mt-10", className)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <h2 className="text-2xl font-medium tracking-tight">{title}</h2>
      <div className="mt-4 divide-y rounded-lg border">{items}</div>
    </section>
  );
}
