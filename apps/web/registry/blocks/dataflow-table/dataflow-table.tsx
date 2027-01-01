"use client"

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react"
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { cn } from "@/lib/utils"

type Row = {
  member: string
  team: string
  role: string
  location: string
  status: "Available" | "Out of office" | "In a meeting" | "Offline"
}

type Column = {
  key: keyof Row
  label: string
}

type SortState = {
  key: keyof Row
  dir: "asc" | "desc"
}

const columns: Column[] = [
  { key: "member", label: "Member" },
  { key: "team", label: "Department" },
  { key: "role", label: "Position" },
  { key: "location", label: "Office" },
  { key: "status", label: "Availability" },
]

const rows: Row[] = [
  { member: "Mina Park", team: "Operations", role: "Program Manager", location: "Singapore", status: "Available" },
  { member: "Leo Martins", team: "Engineering", role: "Frontend Engineer", location: "Berlin", status: "Available" },
  { member: "Sara El-Amin", team: "Design", role: "Product Designer", location: "Dubai", status: "In a meeting" },
  { member: "Jonah Reed", team: "Sales", role: "Account Manager", location: "Toronto", status: "Out of office" },
  { member: "Priya Nandakumar", team: "Engineering", role: "Data Engineer", location: "Bangalore", status: "Available" },
  { member: "Camille Durand", team: "Marketing", role: "Content Strategist", location: "Paris", status: "Offline" },
  { member: "Noah Fischer", team: "Operations", role: "Operations Analyst", location: "Amsterdam", status: "Available" },
  { member: "Yara Haddad", team: "Sales", role: "Sales Lead", location: "Dubai", status: "Available" },
  { member: "Tomás Rivera", team: "Design", role: "Brand Designer", location: "Mexico City", status: "Out of office" },
  { member: "Ivy Chen", team: "Engineering", role: "Platform Engineer", location: "San Francisco", status: "In a meeting" },
  { member: "Owen Clarke", team: "Marketing", role: "Growth Manager", location: "London", status: "Available" },
  { member: "Amina Diallo", team: "Operations", role: "Customer Lead", location: "Dakar", status: "Available" },
  { member: "Riku Sato", team: "Engineering", role: "QA Engineer", location: "Tokyo", status: "Offline" },
  { member: "Elena Popov", team: "Design", role: "UX Researcher", location: "Berlin", status: "Available" },
  { member: "Mateo Silva", team: "Sales", role: "Solutions Consultant", location: "São Paulo", status: "Available" },
  { member: "Hannah Brooks", team: "Marketing", role: "Product Marketer", location: "New York", status: "In a meeting" },
  { member: "Arjun Mehta", team: "Engineering", role: "Backend Engineer", location: "Bangalore", status: "Available" },
  { member: "Lina Vogel", team: "Operations", role: "People Partner", location: "Amsterdam", status: "Out of office" },
  { member: "Samir Qureshi", team: "Sales", role: "Account Executive", location: "London", status: "Available" },
  { member: "Nora Whitaker", team: "Design", role: "Design Lead", location: "Toronto", status: "Available" },
  { member: "Kenji Mori", team: "Engineering", role: "Mobile Engineer", location: "Tokyo", status: "Available" },
  { member: "Fatima Zahra", team: "Marketing", role: "Campaign Manager", location: "Paris", status: "Offline" },
  { member: "Diego Costa", team: "Operations", role: "Finance Analyst", location: "São Paulo", status: "Available" },
  { member: "Maya Patel", team: "Sales", role: "Partnerships Manager", location: "New York", status: "In a meeting" },
  { member: "Sven Lindgren", team: "Engineering", role: "Security Engineer", location: "Stockholm", status: "Available" },
  { member: "Clara Jensen", team: "Design", role: "Visual Designer", location: "Copenhagen", status: "Available" },
  { member: "Omar Farouk", team: "Marketing", role: "SEO Specialist", location: "Dubai", status: "Out of office" },
  { member: "Bea Santos", team: "Operations", role: "Office Manager", location: "Mexico City", status: "Available" },
  { member: "Lucas Meyer", team: "Sales", role: "Sales Engineer", location: "Berlin", status: "Available" },
  { member: "Zoe Turner", team: "Engineering", role: "DevOps Engineer", location: "San Francisco", status: "Offline" },
  { member: "Anika Rao", team: "Design", role: "Motion Designer", location: "Singapore", status: "Available" },
  { member: "Peter Osei", team: "Marketing", role: "Brand Manager", location: "Dakar", status: "Available" },
]

const pageSize = 11

const statusDot: Record<Row["status"], string> = {
  Available: "bg-[#16A34A]",
  "In a meeting": "bg-[#C27A0E]",
  "Out of office": "bg-[#C27A0E]",
  Offline: "bg-[#8A8A93]",
}

function unique(values: string[]) {
  return Array.from(new Set(values))
}

function downloadCsv(data: Row[]) {
  const header = columns.map((column) => column.label)
  const lines = data.map((row) =>
    columns
      .map((column) => `"${String(row[column.key]).replaceAll('"', '""')}"`)
      .join(","),
  )
  const blob = new Blob([[header.join(","), ...lines].join("\n")], {
    type: "text/csv;charset=utf-8;",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "team-directory.csv"
  link.click()
  URL.revokeObjectURL(url)
}

function FilterMenu({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const active = value !== "all"

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative min-w-0 flex-[1_1_160px]">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${value === "all" ? `Any ${label.toLowerCase()}` : value}`}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex h-[42px] w-full items-center gap-2.5 rounded-[10px] border px-3.5 text-left text-sm outline-none transition-[border-color,box-shadow,background-color,color]",
          "border-[var(--df-edge)] bg-[var(--df-field)] text-[var(--df-text)] hover:border-[color-mix(in_srgb,var(--df-edge)_55%,var(--df-text))]",
          "focus-visible:border-[var(--df-accent)] focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--df-accent)_20%,transparent)]",
          open &&
            "border-[var(--df-accent)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--df-accent)_20%,transparent)]",
          active &&
            "border-[color-mix(in_srgb,var(--df-accent)_60%,var(--df-edge))] bg-[color-mix(in_srgb,var(--df-accent)_6%,var(--df-field))]",
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !active && "text-[var(--df-muted)]")}>
          {value === "all" ? `Any ${label.toLowerCase()}` : value}
        </span>
        {active ? (
          <span
            role="button"
            tabIndex={-1}
            aria-label={`Clear ${label.toLowerCase()} filter`}
            className="grid size-5 shrink-0 place-items-center rounded-full text-[var(--df-muted)] hover:bg-[var(--df-hover)] hover:text-[var(--df-text)]"
            onClick={(event) => {
              event.stopPropagation()
              onChange("all")
              setOpen(false)
            }}
          >
            <X className="size-3" />
          </span>
        ) : null}
        <ChevronDown
          className={cn(
            "size-3.5 shrink-0 text-[var(--df-muted)] transition-transform duration-200",
            open && "rotate-180 text-[var(--df-accent)]",
          )}
        />
      </button>
      {open ? (
        <div
          id={id}
          role="listbox"
          className="absolute top-[calc(100%+8px)] left-0 z-30 max-h-80 min-w-full w-max max-w-[280px] overflow-y-auto rounded-[10px] border border-[var(--df-edge)] bg-[var(--df-card)] p-1.5 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.28),0_2px_6px_rgba(0,0,0,0.06)]"
        >
          <div className="px-2.5 pt-1.5 pb-1.5 text-[11px] font-semibold tracking-[0.07em] text-[var(--df-faint)] uppercase">
            {label}
          </div>
          {["all", ...options].map((option) => {
            const selected = option === value
            return (
              <button
                key={option}
                role="option"
                aria-selected={selected}
                type="button"
                onClick={() => {
                  onChange(option)
                  setOpen(false)
                }}
                className={cn(
                  "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-[var(--df-text)] hover:bg-[color-mix(in_srgb,var(--df-text)_6%,transparent)]",
                  selected && "font-medium text-[var(--df-accent)]",
                )}
              >
                <span className="grid size-4 shrink-0 place-items-center text-[var(--df-accent)]">
                  {selected ? <CheckIcon /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {option === "all" ? `Any ${label.toLowerCase()}` : option}
                </span>
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5" aria-hidden="true">
      <path d="M3 8.5 6.5 12 13 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SortIcon({ active, dir }: { active: boolean; dir: "asc" | "desc" }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={cn(
        "size-3.5 transition-opacity",
        active ? "opacity-100 text-[var(--df-accent)]" : "opacity-0 text-[var(--df-muted)] group-hover/th:opacity-100",
      )}
      aria-hidden="true"
    >
      <path
        d={dir === "asc" ? "M8 3v10M4.5 6.5 8 3l3.5 3.5" : "M8 3v10M4.5 9.5 8 13l3.5-3.5"}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function readThemeDark() {
  const root = document.documentElement
  if (root.classList.contains("dark") || root.dataset.theme === "dark") return true
  if (root.classList.contains("light") || root.dataset.theme === "light") return false
  return window.matchMedia("(prefers-color-scheme: dark)").matches
}

function applyDocumentTheme(dark: boolean) {
  const root = document.documentElement
  root.classList.toggle("dark", dark)
  root.classList.toggle("light", !dark)
  root.style.colorScheme = dark ? "dark" : "light"
  try {
    window.localStorage.setItem("theme", dark ? "dark" : "light")
  } catch {
    // localStorage can be unavailable in private or sandboxed contexts.
  }
  window.dispatchEvent(
    new CustomEvent("davinciui:theme-change", {
      detail: { theme: dark ? "dark" : "light" },
    }),
  )
}

function useThemeDark() {
  const [dark, setDark] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const sync = () => setDark(readThemeDark())
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    })
    media.addEventListener("change", sync)
    return () => {
      observer.disconnect()
      media.removeEventListener("change", sync)
    }
  }, [])

  const toggle = () => {
    const next = !readThemeDark()
    setDark(next)
    applyDocumentTheme(next)
  }

  return [dark, toggle] as const
}

export default function DataflowTable({
  title = "Turn CSV Data Into Interactive Tables",
  data = rows,
}: {
  title?: string
  data?: Row[]
}) {
  const [query, setQuery] = useState("")
  const [team, setTeam] = useState("all")
  const [role, setRole] = useState("all")
  const [location, setLocation] = useState("all")
  const [status, setStatus] = useState("all")
  const [sort, setSort] = useState<SortState | null>(null)
  const [page, setPage] = useState(1)
  const [dark, toggleDark] = useThemeDark()

  const teams = useMemo(() => unique(data.map((row) => row.team)).sort(), [data])
  const roles = useMemo(() => unique(data.map((row) => row.role)).sort(), [data])
  const locations = useMemo(() => unique(data.map((row) => row.location)).sort(), [data])
  const statuses = useMemo(() => unique(data.map((row) => row.status)).sort(), [data])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const next = data.filter((row) => {
      if (team !== "all" && row.team !== team) return false
      if (role !== "all" && row.role !== role) return false
      if (location !== "all" && row.location !== location) return false
      if (status !== "all" && row.status !== status) return false
      if (!q) return true
      return [row.member, row.team, row.role, row.location, row.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    })
    if (sort) {
      next.sort((a, b) => {
        const value = String(a[sort.key]).localeCompare(String(b[sort.key]))
        return sort.dir === "asc" ? value : -value
      })
    }
    return next
  }, [data, location, query, role, sort, status, team])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * pageSize
  const visible = filtered.slice(start, start + pageSize)

  useEffect(() => {
    setPage(1)
  }, [query, team, role, location, status])

  const toggleSort = (key: keyof Row) => {
    setSort((current) => {
      if (!current || current.key !== key) return { key, dir: "asc" }
      if (current.dir === "asc") return { key, dir: "desc" }
      return null
    })
  }

  const theme = {
    "--df-page": dark ? "#0F0F11" : "#F3F3F4",
    "--df-card": dark ? "#18181A" : "#FFFFFF",
    "--df-text": dark ? "#F4F4F5" : "#111113",
    "--df-muted": dark ? "#A1A1AA" : "#6B6B74",
    "--df-faint": dark ? "#71717A" : "#A2A2AB",
    "--df-line": dark ? "#2A2A2E" : "#ECECEF",
    "--df-head": dark ? "#1D1D20" : "#F7F7F8",
    "--df-field": dark ? "#141416" : "#FFFFFF",
    "--df-edge": dark ? "#34343A" : "#DEDEE3",
    "--df-hover": dark ? "#202023" : "#FAFAFB",
    "--df-accent": dark ? "#E4E4E7" : "#111113",
    "--df-shadow": dark
      ? "0 1px 2px rgba(0,0,0,.35), 0 18px 40px -20px rgba(0,0,0,.7)"
      : "0 1px 2px rgba(16,16,20,.04), 0 12px 32px -18px rgba(16,16,20,.18)",
  } as CSSProperties

  return (
    <section
      style={theme}
      className="dataflow-root @container flex w-full flex-col gap-7 overflow-hidden bg-[var(--df-page)] p-4 text-[15px] leading-[1.45] text-[var(--df-text)] transition-colors duration-300 @min-[900px]:p-6"
    >
      <style>{`
        .dataflow-root { font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif; }
        .dataflow-root * { box-sizing: border-box; }
        @container (max-width: 680px) {
          .dataflow-root .df-card { padding: 16px !important; }
          .dataflow-root .df-wrap { border: 0 !important; overflow: visible !important; }
          .dataflow-root table, .dataflow-root tbody { display: block; width: 100%; min-width: 0 !important; }
          .dataflow-root thead { display: none; }
          .dataflow-root tbody tr { display: block; border: 1px solid var(--df-line); border-radius: 10px; padding: 6px 16px; margin-bottom: 10px; background: var(--df-card); }
          .dataflow-root tbody td { display: flex !important; justify-content: space-between; gap: 16px; padding: 9px 0 !important; border-bottom: 1px solid var(--df-line) !important; text-align: right !important; white-space: normal !important; max-width: none !important; }
          .dataflow-root tbody td:last-child { border-bottom: 0 !important; }
          .dataflow-root tbody td::before { content: attr(data-label); color: var(--df-muted); font-weight: 400; text-align: left; flex: none; }
          .dataflow-root .df-foot { flex-direction: column; align-items: stretch !important; }
          .dataflow-root .df-pager { justify-content: space-between; }
        }
      `}</style>

      <header>
        <h2 className="m-0 text-[clamp(28px,4vw,34px)] leading-[1.1] font-normal tracking-[-0.025em] text-balance">
          {title}
        </h2>
      </header>

      <div
        className="df-card flex min-h-0 flex-1 flex-col gap-6 rounded-[18px] bg-[var(--df-card)] p-6 shadow-[var(--df-shadow)] transition-colors duration-300"
      >
        <div className="relative z-[5] flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 flex-[1_1_220px] @min-[900px]:max-w-[320px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--df-faint)]" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search people, teams or roles…"
              aria-label="Search table"
              className="h-[42px] w-full rounded-[10px] border border-[var(--df-edge)] bg-[var(--df-field)] pr-3.5 pl-10 text-sm text-[var(--df-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--df-faint)] hover:border-[color-mix(in_srgb,var(--df-edge)_55%,var(--df-text))] focus:border-[var(--df-accent)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--df-accent)_20%,transparent)]"
            />
          </label>

          <FilterMenu label="Department" value={team} options={teams} onChange={setTeam} />
          <FilterMenu label="Position" value={role} options={roles} onChange={setRole} />
          <FilterMenu label="Office" value={location} options={locations} onChange={setLocation} />
          <FilterMenu label="Availability" value={status} options={statuses} onChange={setStatus} />

          <button
            type="button"
            onClick={() => downloadCsv(filtered)}
            className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-[10px] border border-[var(--df-accent)] bg-[var(--df-accent)] px-[18px] text-sm font-medium whitespace-nowrap text-[var(--df-card)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--df-accent)_28%,transparent)]"
          >
            <Download className="size-4" />
            Download CSV
          </button>

          <div className="hidden flex-1 @min-[1100px]:block" />

          <button
            type="button"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={dark}
            onClick={toggleDark}
            className="inline-flex size-[42px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--df-edge)] bg-[var(--df-field)] text-[var(--df-text)] transition-colors hover:bg-[var(--df-hover)] hover:border-[color-mix(in_srgb,var(--df-edge)_55%,var(--df-text))] focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--df-accent)_20%,transparent)]"
          >
            {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          </button>
        </div>

        <div className="df-wrap min-h-0 flex-1 overflow-auto rounded-[10px] border border-[var(--df-line)]">
          <table className="w-full min-w-[650px] border-collapse">
            <thead>
              <tr>
                {columns.map((column) => {
                  const active = sort?.key === column.key
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      className="sticky top-0 z-[1] border-b border-[var(--df-line)] bg-[var(--df-head)] px-5 py-3.5 text-left text-sm font-semibold whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className="group/th inline-flex items-center gap-1.5 text-[var(--df-text)]"
                      >
                        {column.label}
                        <SortIcon active={active} dir={active ? sort.dir : "asc"} />
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {visible.length ? (
                visible.map((row) => (
                  <tr key={row.member} className="transition-colors hover:bg-[var(--df-hover)]">
                    <td data-label="Member" className="max-w-[320px] truncate border-b border-[var(--df-line)] px-5 py-[15px] font-medium whitespace-nowrap">
                      {row.member}
                    </td>
                    <td data-label="Department" className="max-w-[320px] truncate border-b border-[var(--df-line)] px-5 py-[15px] whitespace-nowrap">
                      {row.team}
                    </td>
                    <td data-label="Position" className="max-w-[320px] truncate border-b border-[var(--df-line)] px-5 py-[15px] whitespace-nowrap">
                      {row.role}
                    </td>
                    <td data-label="Office" className="max-w-[320px] truncate border-b border-[var(--df-line)] px-5 py-[15px] whitespace-nowrap">
                      {row.location}
                    </td>
                    <td data-label="Availability" className="max-w-[320px] border-b border-[var(--df-line)] px-5 py-[15px] whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span className={cn("size-[7px] shrink-0 rounded-full", statusDot[row.status])} />
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-[var(--df-muted)]">
                    No results. Try a different search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="df-foot flex items-center justify-between gap-3 text-sm">
          <span className="text-[var(--df-muted)]">
            Showing {filtered.length ? start + 1 : 0}–{Math.min(start + pageSize, filtered.length)} of {filtered.length}
          </span>
          <nav aria-label="Pagination" className="df-pager flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={safePage === 1}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--df-edge)] bg-[var(--df-field)] px-3.5 text-sm font-medium text-[var(--df-text)] transition-colors hover:bg-[var(--df-hover)] disabled:cursor-default disabled:text-[var(--df-faint)] disabled:opacity-80"
            >
              <ChevronLeft className="size-4" />
              Back
            </button>
            <span className="font-medium whitespace-nowrap tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={safePage === totalPages}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--df-edge)] bg-[var(--df-field)] px-3.5 text-sm font-medium text-[var(--df-text)] transition-colors hover:bg-[var(--df-hover)] disabled:cursor-default disabled:text-[var(--df-faint)] disabled:opacity-80"
            >
              Next
              <ChevronRight className="size-4" />
            </button>
          </nav>
        </div>
      </div>
    </section>
  )
}
