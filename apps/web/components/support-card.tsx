"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { X } from "lucide-react"
import { DavinciUILogo } from "@/components/logos/davinci-ui-logo"
import { siteConfig } from "@/lib/site"

const STORAGE_KEY = "davinciui-support-card-v1"
const DISMISS_DAYS = 30

function GitHubIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 0C5.373 0 0 5.372 0 12c0 5.303 3.438 9.8 8.207 11.387.6.11.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.388-1.333-1.757-1.333-1.757-1.089-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.834 2.807 1.305 3.493.998.108-.776.418-1.305.762-1.605-2.666-.304-5.467-1.333-5.467-5.93 0-1.312.469-2.382 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.009-.323 3.301 1.23A11.52 11.52 0 0 1 12 5.8c1.02.005 2.047.139 3.006.404 2.291-1.553 3.298-1.23 3.298-1.23.652 1.653.241 2.874.117 3.176.769.839 1.235 1.91 1.235 3.221 0 4.609-2.807 5.624-5.48 5.921.431.371.824 1.103.824 2.222v3.293c0 .319.192.688.802.576C20.566 21.795 24 17.298 24 12 24 5.372 18.627 0 12 0Z" />
    </svg>
  )
}

function XIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

function hasDismissed() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const value = JSON.parse(raw) as { dismissedAt?: unknown; engaged?: unknown }
    if (value.engaged === true) return true
    if (typeof value.dismissedAt !== "number") return false
    return Date.now() - value.dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

function remember(action: "dismiss" | "engage") {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        action === "engage"
          ? { engaged: true, at: Date.now() }
          : { dismissedAt: Date.now() },
      ),
    )
  } catch {
    // The card still closes for this visit if storage is unavailable.
  }
}

export function SupportCard() {
  const [mounted, setMounted] = React.useState(false)
  const [open, setOpen] = React.useState(false)
  const reduceMotion = useReducedMotion()

  React.useEffect(() => {
    setMounted(true)
    if (hasDismissed()) return
    const timer = window.setTimeout(() => setOpen(true), 900)
    return () => window.clearTimeout(timer)
  }, [])

  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        remember("dismiss")
        setOpen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  if (!mounted) return null

  const close = () => {
    remember("dismiss")
    setOpen(false)
  }

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.aside
          aria-label="Support DavinciUI"
          aria-labelledby="support-card-title"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
          transition={
            reduceMotion
              ? { duration: 0.15 }
              : { type: "spring", stiffness: 420, damping: 34, mass: 0.8 }
          }
          data-support-card
          className="fixed right-4 bottom-4 z-30 w-[min(22rem,calc(100vw-2rem))] print:hidden sm:right-6 sm:bottom-6"
        >
          <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.55)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-foreground/25 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-10 size-36 rounded-full bg-foreground/[0.04] blur-2xl dark:bg-foreground/[0.08]"
            />

            <div className="relative flex items-start gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/70 bg-background p-1.5 shadow-sm">
                <DavinciUILogo className="size-full" />
              </div>

              <div className="min-w-0 flex-1 pr-8">
                <p id="support-card-title" className="text-[13px] font-semibold tracking-[-0.01em] text-foreground">
                  Built in public
                </p>
                <p className="mt-0.5 text-xs leading-[1.5] text-muted-foreground">
                  Follow the build on X, or star DavinciUI on GitHub. It helps
                  more developers find it.
                </p>
              </div>

              <button
                type="button"
                onClick={close}
                aria-label="Dismiss support card"
                className="absolute -top-1 -right-1 grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative mt-3 grid grid-cols-2 gap-2">
              <a
                href={siteConfig.repository}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  remember("engage")
                  setOpen(false)
                }}
                className="group inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
              >
                <GitHubIcon className="size-3.5 transition-transform group-hover:-translate-y-px" />
                Star on GitHub
              </a>
              <a
                href={siteConfig.author.twitter}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  remember("engage")
                  setOpen(false)
                }}
                className="group inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background/70 px-2 text-xs font-medium text-foreground transition-colors hover:border-foreground/20 hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
              >
                <XIcon className="size-3 transition-transform group-hover:-translate-y-px" />
                Follow me on X
              </a>
            </div>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}
