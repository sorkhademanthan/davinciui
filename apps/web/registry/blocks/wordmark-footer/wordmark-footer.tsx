"use client";

import { useId, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";

type FooterLink = {
  label: string;
  href: string;
};

type FooterSocialIcon = "github" | "x" | "linkedin";

type FooterSocial = {
  label: string;
  href: string;
  icon: FooterSocialIcon;
};

type FooterContact = {
  title: string;
  name: string;
  description: string[];
  links: FooterLink[];
  meta: string[];
  socials: FooterSocial[];
};

type FooterColumn = {
  title: string;
  links: FooterLink[];
};

type FooterBadge = {
  kind?: "seal" | "wordmark";
  label: string;
  caption?: string;
};

type FooterNewsletter = {
  title: string;
  prompt: string;
  placeholder: string;
  buttonLabel: string;
  note: string;
  privacyLabel: string;
  privacyHref: string;
  badges: FooterBadge[];
};

export type WordmarkFooterProps = {
  wordmark?: string;
  contact?: Partial<FooterContact>;
  columns?: FooterColumn[];
  newsletter?: Partial<FooterNewsletter>;
  legal?: FooterLink[];
  copyright?: ReactNode;
  credit?: ReactNode;
  onSubscribe?: (email: string) => void | Promise<void>;
  onBackToTop?: () => void;
  className?: string;
};

const defaultContact: FooterContact = {
  title: "Contact",
  name: "DavinciUI",
  description: ["Open source UI library", "React and Tailwind CSS"],
  links: [
    {
      label: "sorkhademanthan@gmail.com",
      href: "mailto:sorkhademanthan@gmail.com",
    },
    { label: "davinciui.com", href: "https://www.davinciui.com" },
  ],
  meta: ["Registry: @davinciui", "License: MIT"],
  socials: [
    {
      label: "GitHub",
      href: "https://github.com/sorkhademanthan/davinciui",
      icon: "github",
    },
    { label: "X", href: "https://x.com/ManthanSorkhade", icon: "x" },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/sorkhademanthan/",
      icon: "linkedin",
    },
  ],
};

const defaultColumns: FooterColumn[] = [
  {
    title: "Explore",
    links: [
      { label: "Components", href: "/experience/components" },
      { label: "Blocks", href: "/blocks" },
      { label: "Documentation", href: "/docs" },
      { label: "Guides", href: "/docs/guides" },
      { label: "About", href: "/about" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Installation", href: "/docs/installation" },
      { label: "Theming", href: "/docs/theming" },
      { label: "Registry", href: "/docs/registry" },
      { label: "MCP server", href: "/docs/mcp" },
      { label: "Changelog", href: "/docs/changelog" },
    ],
  },
];

const defaultNewsletter: FooterNewsletter = {
  title: "Newsletter",
  prompt: "Sign-up for our newsletter",
  placeholder: "Email",
  buttonLabel: "Sign-up",
  note: "By subscribing to the newsletter, you agree to our",
  privacyLabel: "privacy policy",
  privacyHref: "/privacy-policy",
  badges: [
    { kind: "seal", label: "MIT" },
    { kind: "wordmark", label: "shadcn", caption: "registry" },
  ],
};

const defaultLegal: FooterLink[] = [
  { label: "Privacy Policy", href: "/privacy-policy" },
];

const socialPaths: Record<FooterSocialIcon, string> = {
  github:
    "M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z",
  x: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  linkedin:
    "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
};

const titleClass =
  "mb-3 font-sans text-xs font-normal leading-[1.5] tracking-[0.01em] text-[#f7f3ef]/70 @min-[680px]:mb-6";

const bodyTextClass =
  "font-sans text-base leading-[1.15] tracking-[-0.01em] @min-[1200px]:text-[clamp(16px,1.32cqw,19px)] @min-[1200px]:leading-[1.2]";

export function FooterEmblem({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 5000 5000"
      className={className}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(0 5000) scale(1 -1)" fill="currentColor">
        <path d="M1520 3854 c0 -85 32 -241 71 -346 78 -211 206 -405 389 -588 129 -130 243 -221 415 -330 379 -241 496 -331 600 -465 175 -224 220 -471 128 -703 -14 -35 -23 -65 -21 -68 10 -10 170 121 242 197 126 134 207 282 264 486 25 91 27 111 27 288 -1 178 -2 197 -29 295 -49 177 -109 300 -207 425 -190 243 -495 395 -889 444 -47 6 -150 15 -230 21 -252 18 -379 51 -500 128 -71 45 -156 133 -210 216 -24 36 -44 66 -46 66 -2 0 -4 -30 -4 -66z" />
        <path d="M1424 2944 c3 -26 6 -424 6 -886 l0 -839 638 3 637 4 95 26 c98 27 150 47 150 57 0 3 -13 20 -28 36 -38 42 -289 321 -332 369 -19 22 -64 72 -100 111 -36 39 -162 178 -280 310 -561 623 -773 855 -783 855 -6 0 -7 -20 -3 -46z" />
      </g>
    </svg>
  );
}

export function FooterWordmark({
  wordmark,
  className = "",
}: {
  wordmark: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 1923.58 245.31"
      preserveAspectRatio="xMidYMid meet"
      className={"block h-auto w-full overflow-visible " + className}
      aria-hidden="true"
      focusable="false"
    >
      <text
        x="0"
        y="236"
        fill="currentColor"
        textLength="1923.58"
        lengthAdjust="spacingAndGlyphs"
        style={{
          fontFamily:
            'var(--font-serif, "Instrument Serif"), "Instrument Serif", Georgia, serif',
          fontSize: "330px",
          fontWeight: 400,
        }}
      >
        {wordmark.toUpperCase()}
      </text>
    </svg>
  );
}

function FooterBadge({ badge }: { badge: FooterBadge }) {
  if (badge.kind === "seal") {
    return (
      <span className="inline-grid h-[50px] w-[50px] shrink-0 place-items-center rounded-[2px] border border-current">
        <span className="flex flex-col items-center gap-[3px] leading-none">
          <FooterEmblem className="size-4" />
          <span className="font-sans text-[8px] font-semibold tracking-[0.08em]">
            {badge.label}
          </span>
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-[6px] leading-none">
      <span className="font-sans text-[27px] font-semibold leading-none tracking-[-0.05em]">
        {badge.label}
      </span>
      {badge.caption ? (
        <span className="max-w-[58px] font-sans text-[8px] leading-[1.15]">
          {badge.caption}
        </span>
      ) : null}
    </span>
  );
}

export default function WordmarkFooter({
  wordmark = "DavinciUI",
  contact: contactProp,
  columns = defaultColumns,
  newsletter: newsletterProp,
  legal = defaultLegal,
  copyright,
  credit,
  onSubscribe,
  onBackToTop,
  className = "",
}: WordmarkFooterProps = {}) {
  const baseId = useId();
  const contact = { ...defaultContact, ...contactProp };
  const newsletter = { ...defaultNewsletter, ...newsletterProp };
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "done" | "error">("idle");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setStatus("error");
      return;
    }
    setPending(true);
    try {
      await onSubscribe?.(value);
      setStatus("done");
    } catch {
      setStatus("error");
    } finally {
      setPending(false);
    }
  }

  function toTop() {
    if (onBackToTop) return onBackToTop();
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  const year = new Date().getFullYear();
  const resolvedCopyright = copyright ?? `© ${year} ${wordmark}`;
  const resolvedCredit = credit ?? (
    <>
      Built by{" "}
      <a
        href="https://www.manthansorkhade.in/"
        target="_blank"
        rel="noreferrer"
      >
        Manthan Sorkhade
      </a>
    </>
  );
  const inputId = `${baseId}-newsletter-email`;
  const noteId = `${baseId}-newsletter-note`;

  return (
    <footer
      aria-label={`${wordmark} footer`}
      className={
        "@container relative isolate flex w-full flex-col justify-end overflow-hidden bg-[#241f19] font-sans text-[#f7f3ef] @min-[680px]:min-h-svh [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-[3px] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-[3px] [&_input:focus-visible]:outline-2 [&_input:focus-visible]:outline-offset-[3px] " +
        className
      }
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center overflow-hidden text-[#514538] opacity-[0.16] [container-type:size]"
      >
        <FooterEmblem className="w-[max(125vw,125vh)] max-w-none shrink-0 supports-[width:1cqw]:w-[max(125cqw,125cqh)]" />
      </div>

      <div className="relative px-5 @min-[1200px]:px-[100px]">
        <div className="grid grid-cols-1 gap-x-4 gap-y-10 pt-12 @min-[680px]:grid-cols-6 @min-[680px]:pt-[100px] @min-[1200px]:grid-cols-4 @min-[1200px]:pt-[150px]">
          <div className="min-w-0 @min-[680px]:col-span-2 @min-[680px]:pr-6 @min-[1200px]:col-span-1">
            <h2 className={titleClass}>{contact.title}</h2>
            <div className={bodyTextClass}>
              <p>
                <span className="block">{contact.name}</span>
                {contact.description.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
                {contact.links.map((link) => (
                  <span key={link.href} className="block">
                    <a
                      href={link.href}
                      className="text-inherit no-underline underline-offset-[3px] hover:underline focus-visible:underline"
                    >
                      {link.label}
                    </a>
                  </span>
                ))}
              </p>
              <div aria-hidden="true" className="h-[1.15em]" />
              <p>
                {contact.meta.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </p>
            </div>
            <ul className="mt-6 flex items-center gap-4 @min-[680px]:mt-4">
              {contact.socials.map((social) => (
                <li key={social.href}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={social.label}
                    className="-m-1 inline-flex size-7 items-center justify-center text-inherit transition-opacity duration-200 hover:opacity-70"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="size-5"
                      fill="currentColor"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d={socialPaths[social.icon]} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {columns.map((column, index) => {
            const headingId = `${baseId}-column-${index}`;
            return (
              <nav
                key={column.title}
                aria-labelledby={headingId}
                className="min-w-0 @min-[680px]:col-span-2 @min-[680px]:pr-6 @min-[1200px]:col-span-1"
              >
                <h2 id={headingId} className={titleClass}>
                  {column.title}
                </h2>
                <ul className="group/list flex flex-col items-start font-serif text-2xl leading-[1.15] tracking-[0.005em] @min-[1200px]:gap-[5px]">
                  {column.links.map((link) => (
                    <li
                      key={link.href}
                      className="transition-opacity duration-200 group-hover/list:opacity-40 hover:opacity-100 focus-within:opacity-100"
                    >
                      <a
                        href={link.href}
                        className="inline-block text-inherit no-underline decoration-[1px] underline-offset-[3px] hover:underline focus-visible:underline"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}

          <div className="min-w-0 @min-[680px]:col-span-3 @min-[680px]:pr-6 @min-[1200px]:col-span-1">
            <h2 className={titleClass}>{newsletter.title}</h2>
            <p className={bodyTextClass}>{newsletter.prompt}</p>
            <form onSubmit={handleSubmit} noValidate className="relative mt-[18px]">
              <label htmlFor={inputId} className="sr-only">
                {newsletter.placeholder}
              </label>
              <input
                id={inputId}
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder={newsletter.placeholder}
                aria-describedby={noteId}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (status !== "idle") setStatus("idle");
                }}
                className="h-[60px] w-full rounded-[32px] border-0 bg-[#514538] py-0 pr-[118px] pl-5 text-base tracking-[-0.01em] text-[#f7f3ef] outline-none transition-colors placeholder:text-[#f7f3ef]/55 @min-[1200px]:text-[clamp(16px,1.32cqw,19px)]"
              />
              <button
                type="submit"
                disabled={pending}
                className="absolute top-1/2 right-[7px] inline-flex h-11 -translate-y-1/2 cursor-pointer items-center gap-1.5 rounded-[32px] border-0 bg-[#241f19] px-4 text-sm leading-none font-medium text-[#f7f3ef] transition-colors hover:bg-[#f7f3ef] hover:text-[#241f19] disabled:cursor-default disabled:opacity-70"
              >
                <span>
                  {status === "done" ? "Signed up" : newsletter.buttonLabel}
                </span>
                {status === "done" ? (
                  <Check className="size-3.5" strokeWidth={1.75} />
                ) : (
                  <ArrowRight className="size-3.5" strokeWidth={1.5} />
                )}
              </button>
            </form>
            <p
              id={noteId}
              className="mt-4 text-xs leading-[1.15] text-[#f7f3ef]/75"
            >
              {newsletter.note}{" "}
              <a
                href={newsletter.privacyHref}
                className="text-inherit underline decoration-[#f7f3ef]/70 underline-offset-2 hover:decoration-[#f7f3ef]"
              >
                {newsletter.privacyLabel}
              </a>
              .
            </p>
            {status !== "idle" ? (
              <p
                role={status === "error" ? "alert" : "status"}
                aria-live="polite"
                className={
                  "mt-2 text-xs leading-[1.15] " +
                  (status === "error" ? "text-[#ffb4a2]" : "text-[#f7f3ef]")
                }
              >
                {status === "error"
                  ? "Enter a valid email address."
                  : "Thanks, you are on the list."}
              </p>
            ) : null}
            {newsletter.badges.length > 0 ? (
              <div className="mt-16 flex flex-wrap items-center gap-4 @min-[1200px]:mt-[52px]">
                {newsletter.badges.map((badge) => (
                  <FooterBadge key={badge.label} badge={badge} />
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-12 @min-[680px]:mt-[100px] @min-[1200px]:mt-[150px]">
          <FooterWordmark wordmark={wordmark} />
        </div>

        <div className="mt-8 grid grid-cols-2 gap-y-2 py-10 text-base leading-[1.15] @min-[680px]:flex @min-[680px]:flex-col @min-[680px]:gap-y-2 @min-[1200px]:flex-row @min-[1200px]:items-center @min-[1200px]:justify-between @min-[1200px]:gap-y-0 @min-[1200px]:text-xl [&_a]:text-inherit [&_a]:no-underline [&_a:hover]:underline [&_a:hover]:underline-offset-[3px] [&_a:focus-visible]:underline [&_a:focus-visible]:underline-offset-[3px]">
          <p className="order-1 text-left @min-[680px]:text-center @min-[1200px]:text-left">
            {resolvedCopyright}
          </p>
          <ul className="order-2 flex flex-wrap justify-end gap-x-5 gap-y-1 text-right @min-[680px]:justify-center @min-[680px]:text-center">
            {legal.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
          <p className="order-3 text-left @min-[680px]:order-4 @min-[680px]:text-right">
            {resolvedCredit}
          </p>
          <div className="order-4 text-right @min-[680px]:order-3 @min-[680px]:text-center">
            <button
              type="button"
              onClick={toTop}
              className="-m-3 inline-block cursor-pointer border-0 bg-transparent p-3 text-inherit underline-offset-[3px] hover:underline focus-visible:underline"
            >
              Back to top
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
