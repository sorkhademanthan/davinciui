"use client"

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Ellipsis,
  Filter,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react"
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { cn } from "@/lib/utils"

type Status = "Active" | "Trial" | "Paused" | "Churned"

type Customer = {
  id: string
  name: string
  email: string
  company: string
  plan: "Starter" | "Growth" | "Scale" | "Enterprise"
  status: Status
  mrr: number
  seats: number
  health: number
  joined: string
  country: string
}

type SortKey = keyof Pick<Customer, "name" | "email" | "company" | "plan" | "status" | "mrr" | "seats" | "health" | "joined" | "country">

type SortState = { key: SortKey; dir: "asc" | "desc" }[]

type Column = { key: SortKey; label: string; align?: "left" | "right"; width: number }

const columns: Column[] = [
  { key: "name", label: "Customer", width: 240 },
  { key: "email", label: "Email", width: 250 },
  { key: "company", label: "Company", width: 170 },
  { key: "plan", label: "Plan", width: 130 },
  { key: "status", label: "Status", width: 140 },
  { key: "mrr", label: "MRR", align: "right", width: 120 },
  { key: "seats", label: "Seats", align: "right", width: 110 },
  { key: "health", label: "Health", align: "right", width: 150 },
  { key: "joined", label: "Joined", width: 140 },
  { key: "country", label: "Country", width: 140 },
]

function makeData(): Customer[] {
  const cities = ["Northpeak", "Cinder Labs", "Fern Studio", "Harborlane", "Pavilion Health", "Luma Retail", "Goldline", "Kindred", "Atlas Media", "Novaworks", "Brightcart", "Fieldnote", "Maison Pixel", "Seabird Travel", "Pinecone AI", "ViaLab", "Solstice", "Drift Commerce", "SummitOps", "Klarwerk", "Copperfox", "Lunawave", "Fjordly", "Signalpath"]
  const out: Customer[] = []
  for (let i = 0; i < 72; i++) {
    const n = i + 1
    const names = ["Rhea Kapoor","Julian Park","Marta Silva","Daniel Cho","Aisha Rahman","Tom Becker","Nia Mensah","Ethan Brooks","Sofia Marin","Kenji Mori","Lina Haddad","Marcus Lee","Chloe Martin","Omar Youssef","Hannah Wright","Lucas Ferreira","Amelia Grant","Victor Nguyen","Priya Anand","Jonas Weber","Isla Thompson","Mateo Rios","Sara Nilsson","Ben Carter","Zara Quinn","Leo Fischer","Mina Okoye","Arlo Bennett","Noor Ali","Ivy Chen","Samir Das","Elena Popov","Theo James","Yuna Kim","Caleb Stone","Dina Farah","Remy Laurent","Ava Cole","Hugo Reis","Pia Sato","Nate Young","Luca Bianchi","Maya Singh","Owen Hale","Kira Novak","Felix Braun","Ruby Shah","Jude Miller","Tara Iqbal","Miles Orr","Sana Malik","Eric Walsh","Leah Costa","Adam Price","Nora Blum","Ian Ford","Mila Petrov","Ross Grant","Aya Tan","Joel King","Cora Diaz","Max Hart","Tess Ward","Gia Long","Sean Moss","Lila Ray","Paul Voss","Zoe Nash","Omar Kent","Faye Dunn","Neil Page","Ruth Lowe"]
    const name = names[i % names.length]!
    const slug = name.toLowerCase().replace(/[^a-z]+/g, ".")
    const company = cities[i % cities.length]!
    const domain = company.toLowerCase().replace(/[^a-z]+/g, "") + ".com"
    const statuses: Status[] = ["Active", "Active", "Trial", "Paused", "Active", "Churned", "Active", "Trial", "Active"]
    const plans: Customer["plan"][] = ["Starter", "Growth", "Scale", "Enterprise", "Growth", "Starter", "Scale", "Growth", "Enterprise"]
    const countries = ["India","United States","Portugal","Canada","United Arab Emirates","Germany","Ghana","United States","Spain","Japan","Jordan","Singapore","France","Egypt","United Kingdom","Brazil","Australia","Vietnam","India","Germany","Canada","Mexico","Sweden","United States"]
    const plan = plans[i % plans.length]!
    const status = statuses[i % statuses.length]!
    const mrrBase = plan === "Starter" ? 59 : plan === "Growth" ? 220 : plan === "Scale" ? 680 : 2200
    const mrr = status === "Trial" ? 0 : mrrBase + ((i * 17) % 140) - 40
    const seats = plan === "Starter" ? 2 + (i % 6) : plan === "Growth" ? 5 + (i % 14) : plan === "Scale" ? 16 + (i % 28) : 60 + (i % 140)
    const health = status === "Churned" ? 8 + (i % 18) : status === "Paused" ? 28 + (i % 25) : status === "Trial" ? 55 + (i % 25) : 68 + (i % 30)
    const month = String(((i % 12) + 1)).padStart(2, "0")
    const day = String(((i % 27) + 1)).padStart(2, "0")
    out.push({
      id: `row-${n}`,
      name,
      email: `${slug}@${domain}`,
      company,
      plan,
      status,
      mrr: Math.max(0, mrr),
      seats,
      health,
      joined: `202${(i % 3) + 4}-${month}-${day}`,
      country: countries[i % countries.length]!,
    })
  }
  return out
}

const initialData = makeData()

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function formatDate(value: string) {
  const date = new Date(value + "T00:00:00")
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

function money(value: number) {
  return `$${value.toLocaleString("en-US")}`
}

function statusTone(status: Status) {
  switch (status) {
    case "Active":
      return { dot: "bg-[#15803d]", text: "text-[#166534] dark:text-[#86efac]", bg: "bg-[#15803d]/10" }
    case "Trial":
      return { dot: "bg-[#b45309]", text: "text-[#92400e] dark:text-[#fcd34d]", bg: "bg-[#b45309]/10" }
    case "Paused":
      return { dot: "bg-[#b91c1c]", text: "text-[#991b1b] dark:text-[#fca5a5]", bg: "bg-[#b91c1c]/10" }
    case "Churned":
      return { dot: "bg-[#71717a]", text: "text-[#52525b] dark:text-[#d4d4d8]", bg: "bg-zinc-500/10" }
  }
}

function compare(a: Customer, b: Customer, key: SortKey) {
  const av = a[key]
  const bv = b[key]
  if (typeof av === "number" && typeof bv === "number") return av - bv
  return String(av).localeCompare(String(bv))
}

function downloadCsv(rows: Customer[]) {
  const header = ["Customer", "Email", "Company", "Plan", "Status", "MRR", "Seats", "Health", "Joined", "Country"]
  const body = rows.map((row) => [row.name, row.email, row.company, row.plan, row.status, row.mrr, row.seats, row.health, row.joined, row.country]
    .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
  const blob = new Blob([[header.join(","), ...body].join("\n")], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "customers.csv"
  link.click()
  URL.revokeObjectURL(url)
}

export default function CsvDataPro({
  title = "Customers",
  data = initialData,
}: {
  title?: string
  data?: Customer[]
}) {
  const [query, setQuery] = useState("")
  const [tab, setTab] = useState<"All" | Status>("All")
  const [sorts, setSorts] = useState<SortState>([])
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(13)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable")
  const [visibleCols, setVisibleCols] = useState<Record<SortKey, boolean>>({
    name: true, email: true, company: true, plan: true, status: true, mrr: true, seats: true, health: true, joined: true, country: true,
  })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [dark, setDark] = useState(false)
  const [planFilter, setPlanFilter] = useState<string>("all")
  const [countryFilter, setCountryFilter] = useState<string>("all")
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!filtersOpen && !viewOpen && !exportOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setFiltersOpen(false)
        setViewOpen(false)
        setExportOpen(false)
      }
    }
    window.addEventListener("pointerdown", onPointerDown)
    return () => window.removeEventListener("pointerdown", onPointerDown)
  }, [filtersOpen, viewOpen, exportOpen])

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const sync = () => {
      if (root.classList.contains("dark")) return setDark(true)
      if (root.classList.contains("light")) return setDark(false)
      setDark(media.matches)
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })
    media.addEventListener("change", sync)
    return () => { observer.disconnect(); media.removeEventListener("change", sync) }
  }, [])

  useEffect(() => { setPage(1) }, [query, tab, planFilter, countryFilter, perPage])

  const plans = useMemo(() => Array.from(new Set(data.map((r) => r.plan))), [data])
  const countries = useMemo(() => Array.from(new Set(data.map((r) => r.country))).sort(), [data])

  const counts = useMemo(() => {
    const base = { All: data.length, Active: 0, Trial: 0, Paused: 0, Churned: 0 } as Record<string, number>
    for (const row of data) base[row.status] = (base[row.status] || 0) + 1
    return base
  }, [data])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let rows = data.filter((row) => {
      if (tab !== "All" && row.status !== tab) return false
      if (planFilter !== "all" && row.plan !== planFilter) return false
      if (countryFilter !== "all" && row.country !== countryFilter) return false
      if (!q) return true
      return [row.name, row.email, row.company, row.plan, row.status, row.country].join(" ").toLowerCase().includes(q)
    })
    if (sorts.length) {
      rows = [...rows].sort((a, b) => {
        for (const sort of sorts) {
          const value = compare(a, b, sort.key)
          if (value !== 0) return sort.dir === "asc" ? value : -value
        }
        return 0
      })
    }
    return rows
  }, [countryFilter, data, planFilter, query, sorts, tab])

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * perPage
  const pageRows = filtered.slice(start, start + perPage)
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((row) => selected.has(row.id))

  const toggleSort = (key: SortKey, multi: boolean) => {
    setSorts((current) => {
      const existing = current.find((s) => s.key === key)
      if (!multi) {
        if (!existing) return [{ key, dir: "asc" }]
        if (existing.dir === "asc") return [{ key, dir: "desc" }]
        return []
      }
      if (!existing) return [...current, { key, dir: "asc" }]
      if (existing.dir === "asc") return current.map((s) => s.key === key ? { ...s, dir: "desc" as const } : s)
      return current.filter((s) => s.key !== key)
    })
  }

  const totals = useMemo(() => ({
    mrr: filtered.reduce((sum, row) => sum + row.mrr, 0),
    seats: filtered.reduce((sum, row) => sum + row.seats, 0),
    health: filtered.length ? Math.round(filtered.reduce((sum, row) => sum + row.health, 0) / filtered.length) : 0,
  }), [filtered])

  const activeCols = columns.filter((col) => visibleCols[col.key] || col.key === "name")
  const rowPad = density === "compact" ? "py-2" : "py-3"

  const theme = {
    "--bg": dark ? "#111113" : "#ffffff",
    "--panel": dark ? "#18181b" : "#ffffff",
    "--head": dark ? "#1c1c20" : "#fafafb",
    "--row": dark ? "#141416" : "#ffffff",
    "--stripe": dark ? "#161618" : "#fbfbfc",
    "--hover": dark ? "#1f1f23" : "#f5f5f7",
    "--line": dark ? "#2d2d32" : "#e8e8ec",
    "--edge": dark ? "#3f3f46" : "#c9c9d2",
    "--text": dark ? "#f4f4f5" : "#16161a",
    "--muted": dark ? "#a1a1aa" : "#686874",
    "--subtle": dark ? "#71717a" : "#9d9da8",
    "--shadow": dark ? "0 18px 44px -16px rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.3)" : "0 18px 44px -16px rgba(20,20,30,.24), 0 2px 6px rgba(20,20,30,.05)",
    "--ac": dark ? "#818cf8" : "rgb(91, 91, 214)",
    "--ac-soft": dark ? "rgba(129,140,248,.15)" : "color-mix(in srgb, rgb(91, 91, 214) 13%, transparent)",
    "--sel": dark ? "rgba(129,140,248,.09)" : "color-mix(in srgb, rgb(91, 91, 214) 7%, #ffffff)",
    "--selh": dark ? "rgba(129,140,248,.14)" : "color-mix(in srgb, rgb(91, 91, 214) 11%, #ffffff)",
  } as CSSProperties

  return (
    <div style={theme} className="@container w-full bg-[color-mix(in_srgb,var(--bg)_92%,#8a8a8a_8%)] p-3 @min-[900px]:p-6">
    <section className="csvpro relative mx-auto flex w-full max-w-[1600px] flex-col overflow-hidden rounded-[14px] border border-[var(--line)] bg-[var(--bg)] text-[var(--text)] shadow-[var(--shadow)] outline-none" tabIndex={-1}>
      <style>{`
        .csvpro { font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif; font-size: 14px; line-height: 1.45; container-type: inline-size; }
        .csvpro * { box-sizing: border-box; }
        .csvpro .tb { height:34px; display:inline-flex; align-items:center; gap:7px; padding:0 12px; border-radius:10px; border:1px solid var(--line); background:var(--panel); color:var(--text); font-size:13px; font-weight:500; cursor:pointer; white-space:nowrap; transition:background .15s,border-color .15s; }
        .csvpro .tb:hover, .csvpro .tb[data-on="1"] { background:var(--hover); border-color:var(--edge); }
        .csvpro .tb.pr { background:var(--ac); border-color:var(--ac); color:#fff; }
        .csvpro .tb.pr:hover { filter:brightness(.92); }
        .csvpro .tab { height:30px; display:inline-flex; align-items:center; gap:7px; padding:0 11px; border:0; border-radius:999px; background:transparent; color:var(--muted); font-weight:500; cursor:pointer; white-space:nowrap; transition:background .15s,color .15s; }
        .csvpro .tab:hover { color:var(--text); }
        .csvpro .tab[data-on="1"] { background:var(--hover); color:var(--text); }
        .csvpro .chip { height:28px; display:inline-flex; align-items:center; gap:6px; padding:0 4px 0 10px; border:1px solid var(--line); border-radius:999px; background:var(--panel); font-size:12px; cursor:pointer; white-space:nowrap; }
        .csvpro .pg { min-width:30px; height:30px; padding:0 8px; border-radius:8px; border:0; background:transparent; color:var(--muted); cursor:pointer; font-variant-numeric:tabular-nums; }
        .csvpro .pg:hover { background:var(--hover); color:var(--text); }
        .csvpro .pg[data-on="1"] { background:var(--ac-soft); color:var(--ac); font-weight:600; }
        .csvpro .hb { display:inline-flex; align-items:center; gap:6px; border:0; background:transparent; padding:4px 6px; margin:0 -6px; border-radius:6px; color:inherit; max-width:calc(100% + 12px); cursor:pointer; }
        .csvpro .hb:hover { color:var(--text); background:var(--hover); }
        .csvpro tbody tr[data-alt="1"]>td { background:var(--stripe); }
        .csvpro tbody tr:hover>td { background:var(--hover); }
        .csvpro tbody tr[data-sel="1"]>td { background:var(--sel); }
        .csvpro tbody tr[data-sel="1"]:hover>td { background:var(--selh); }
        .csvpro .sc::-webkit-scrollbar{width:10px;height:10px}
        .csvpro .sc::-webkit-scrollbar-thumb{background:var(--line);border-radius:10px;border:2px solid var(--bg)}
        .csvpro .pop{animation:csvpop .16s ease-out}
        @keyframes csvpop{from{opacity:0;transform:translateY(-4px) scale(.985)}to{opacity:1;transform:none}}
        @container (max-width: 760px) {
          .csvpro .desktop-only { display:none !important; }
        }
      `}</style>

      <div ref={menuRef} className="flex flex-col gap-4 border-b border-[var(--line)] px-4 py-4 @min-[900px]:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="text-[20px] font-semibold tracking-[-0.02em]">{title}</div>
            <span className="rounded-full border border-[var(--line)] px-2 py-[2px] text-[12px] text-[var(--muted)] tabular-nums">{data.length} records</span>
            {selected.size > 0 && <span className="rounded-full bg-[var(--ac-soft)] px-2 py-[2px] text-[12px] font-medium text-[var(--ac)] tabular-nums">{selected.size} selected</span>}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="tb" onClick={() => { const input = document.createElement("input"); input.type="file"; input.accept=".csv"; input.onchange=()=>{}; input.click() }}>
              <Upload className="size-[15px]" /><span className="hidden @min-[520px]:inline">Import</span>
            </button>
            <div className="relative">
              <button type="button" className="tb pr" onClick={() => setExportOpen((v) => !v)} aria-expanded={exportOpen} aria-haspopup="menu">
                <Download className="size-[15px]" /><span className="hidden @min-[520px]:inline">Export</span><ChevronDown className="size-3.5 opacity-80" />
              </button>
              {exportOpen && (
                <div className="pop absolute right-0 top-[calc(100%+8px)] z-30 min-w-[180px] rounded-[12px] border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-[var(--shadow)]" role="menu">
                  {["Export CSV", "Export filtered rows"].map((item) => (
                    <button key={item} role="menuitem" type="button" className="flex min-h-[34px] w-full items-center rounded-[8px] px-2.5 text-left text-[13px] hover:bg-[var(--hover)]" onClick={() => { downloadCsv(item === "Export CSV" ? data : filtered); setExportOpen(false) }}>{item}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="-mx-1 flex gap-0.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Status tabs">
          {(["All", "Active", "Churned", "Paused", "Trial"] as const).map((item) => (
            <button key={item} role="tab" aria-selected={tab === item} data-on={tab === item ? "1" : "0"} type="button" className="tab" onClick={() => setTab(item)}>
              {item !== "All" && <span className={cn("size-[6px] rounded-full", item === "Paused" ? "bg-[#b91c1c]" : statusTone(item).dot)} />}
              {item}
              <span className="text-[var(--subtle)] tabular-nums">{counts[item]}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-[34px] min-w-0 flex-[1_1_220px] max-w-[400px] items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-2.5 text-[var(--subtle)]">
            <Search className="size-[15px] shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customers, companies..." aria-label="Search records" className="h-full min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[var(--text)] outline-none placeholder:text-[var(--subtle)]" />
            {query ? <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="grid size-5 place-items-center rounded-full hover:bg-[var(--hover)]"><X className="size-3" /></button> : <kbd className="hidden rounded border border-[var(--line)] px-1.5 py-0.5 text-[11px] @min-[700px]:inline">/</kbd>}
          </label>

          <div className="relative">
            <button type="button" className="tb" data-on={filtersOpen || planFilter !== "all" || countryFilter !== "all" ? "1" : "0"} onClick={() => { setFiltersOpen((v)=>!v); setViewOpen(false) }}>
              <Filter className="size-[15px]" />Filter
              {(planFilter !== "all" || countryFilter !== "all") && <span className="grid min-w-5 rounded-full bg-[var(--ac-soft)] px-1.5 text-[11px] text-[var(--ac)]">{[planFilter!=="all",countryFilter!=="all"].filter(Boolean).length}</span>}
            </button>
            {filtersOpen && (
              <div className="pop absolute left-0 top-[calc(100%+8px)] z-30 w-[280px] rounded-[12px] border border-[var(--line)] bg-[var(--panel)] p-3 shadow-[var(--shadow)]">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--subtle)]">Filters</div>
                <label className="mb-2 block text-[12px] text-[var(--muted)]">Plan
                  <select value={planFilter} onChange={(e)=>setPlanFilter(e.target.value)} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--line)] bg-[var(--bg)] px-2 text-[13px] text-[var(--text)]"><option value="all">All plans</option>{plans.map((p)=><option key={p} value={p}>{p}</option>)}</select>
                </label>
                <label className="block text-[12px] text-[var(--muted)]">Country
                  <select value={countryFilter} onChange={(e)=>setCountryFilter(e.target.value)} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--line)] bg-[var(--bg)] px-2 text-[13px] text-[var(--text)]"><option value="all">All countries</option>{countries.map((c)=><option key={c} value={c}>{c}</option>)}</select>
                </label>
                {(planFilter!=="all"||countryFilter!=="all") && <button type="button" className="mt-3 text-[12px] font-medium text-[var(--ac)]" onClick={()=>{setPlanFilter("all"); setCountryFilter("all")}}>Clear filters</button>}
              </div>
            )}
          </div>

          <div className="relative">
            <button type="button" className="tb" data-on={viewOpen?"1":"0"} onClick={() => { setViewOpen((v)=>!v); setFiltersOpen(false) }}><SlidersHorizontal className="size-[15px]" />View</button>
            {viewOpen && (
              <div className="pop absolute left-0 top-[calc(100%+8px)] z-30 w-[260px] rounded-[12px] border border-[var(--line)] bg-[var(--panel)] p-3 shadow-[var(--shadow)]">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--subtle)]">Density</div>
                <div className="mb-3 flex gap-1 rounded-[8px] bg-[var(--hover)] p-1">
                  {(["comfortable","compact"] as const).map((d)=>(
                    <button key={d} type="button" onClick={()=>setDensity(d)} className={cn("h-[30px] flex-1 rounded-[7px] text-[12px] font-medium capitalize", density===d?"bg-[var(--panel)] text-[var(--text)] shadow-[0_1px_2px_rgba(0,0,0,.08)]":"text-[var(--muted)]")}>{d}</button>
                  ))}
                </div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--subtle)]">Columns</div>
                <div className="space-y-1">
                  {columns.filter(c=>c.key!=="name").map((col)=>(
                    <label key={col.key} className="flex items-center gap-2 rounded-[6px] px-1 py-1 text-[13px] hover:bg-[var(--hover)]"><input type="checkbox" checked={visibleCols[col.key]} onChange={(e)=>setVisibleCols((v)=>({...v,[col.key]:e.target.checked}))} className="accent-[var(--ac)]" />{col.label}</label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {(planFilter!=="all"||countryFilter!=="all") && (
            <>
              {planFilter!=="all" && <button type="button" className="chip" onClick={()=>setPlanFilter("all")}><span className="text-[var(--muted)]">Plan:</span>{planFilter}<span className="grid size-5 place-items-center rounded-full text-[var(--subtle)] hover:bg-[var(--hover)]"><X className="size-3"/></span></button>}
              {countryFilter!=="all" && <button type="button" className="chip" onClick={()=>setCountryFilter("all")}><span className="text-[var(--muted)]">Country:</span>{countryFilter}<span className="grid size-5 place-items-center rounded-full text-[var(--subtle)] hover:bg-[var(--hover)]"><X className="size-3"/></span></button>}
              <button type="button" className="text-[12px] font-medium text-[var(--ac)] hover:underline" onClick={()=>{setPlanFilter("all");setCountryFilter("all");setQuery("");setTab("All")}}>Clear all</button>
            </>
          )}
        </div>
      </div>

      <div className="sc min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[1180px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-[4] h-10 w-11 border-b border-[var(--line)] bg-[var(--head)] text-center">
                <input type="checkbox" aria-label="Select rows on this page" checked={allVisibleSelected} onChange={(e)=>{ setSelected((prev)=>{ const next=new Set(prev); pageRows.forEach((r)=> { if (e.target.checked) { next.add(r.id) } else { next.delete(r.id) } }); return next }) }} className="size-4 accent-[var(--ac)]" />
              </th>
              {activeCols.map((col) => {
                const sort = sorts.find((s)=>s.key===col.key)
                const sticky = col.key === "name"
                return (
                  <th key={col.key} className={cn("sticky top-0 z-[3] h-10 border-b border-[var(--line)] bg-[var(--head)] px-3.5 text-[12px] font-medium whitespace-nowrap text-[var(--muted)] select-none", col.align==="right"?"text-right":"text-left", sticky && "left-11 z-[4] shadow-[inset_-1px_0_0_var(--line)]")} style={{minWidth: col.width}}>
                    <button type="button" className={cn("hb group", col.align==="right" && "flex-row-reverse")} title="Sort · Shift-click to add a secondary sort" onClick={(e)=>toggleSort(col.key, e.shiftKey)}>
                      <span className="truncate">{col.label}</span>
                      <span className={cn("text-[10px] transition-opacity", sort ? "text-[var(--ac)] opacity-100" : "text-[var(--subtle)] opacity-0 group-hover:opacity-100")}>{sort ? (sort.dir==="asc"?"↑":"↓") : "↕"}</span>
                    </button>
                  </th>
                )
              })}
              <th className="sticky top-0 z-[3] h-10 w-12 border-b border-[var(--line)] bg-[var(--head)]"></th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, i) => {
              const isSel = selected.has(row.id)
              const tone = statusTone(row.status)
              return (
                <tr key={row.id} data-sel={isSel?"1":"0"} data-alt={i%2?"1":"0"} className="group">
                  <td className={cn("sticky left-0 z-[2] border-b border-[var(--line)] bg-[var(--row)] px-0 text-center", rowPad)}>
                    <input type="checkbox" aria-label={`Select ${row.name}`} checked={isSel} onChange={(e)=>setSelected((prev)=>{ const next=new Set(prev); if (e.target.checked) { next.add(row.id) } else { next.delete(row.id) } return next })} className="size-4 accent-[var(--ac)]" />
                  </td>
                  {activeCols.map((col) => {
                    const sticky = col.key === "name"
                    const common = cn("border-b border-[var(--line)] bg-[var(--row)] px-3.5 text-[13px] whitespace-nowrap", rowPad, col.align==="right"?"text-right":"text-left", sticky && "sticky left-11 z-[2] shadow-[inset_-1px_0_0_var(--line)]")
                    if (col.key === "name") return (
                      <td key={col.key} className={common}>
                        <div className="flex items-center gap-3">
                          <div className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--ac-soft)] text-[10px] font-semibold text-[var(--ac)]">{initials(row.name)}</div>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[var(--text)]">{row.name}</div>
                          </div>
                        </div>
                      </td>
                    )
                    if (col.key === "email") return <td key={col.key} className={cn(common, "text-[var(--muted)]")}><a href={`mailto:${row.email}`} className="hover:underline">{row.email}</a></td>
                    if (col.key === "status") return <td key={col.key} className={common}><span className="inline-flex items-center gap-2 text-[13px]"><span className={cn("size-[6px] shrink-0 rounded-full", tone.dot)} />{row.status}</span></td>
                    if (col.key === "mrr") return <td key={col.key} className={cn(common, "tabular-nums")}>{money(row.mrr)}</td>
                    if (col.key === "seats") return <td key={col.key} className={cn(common, "tabular-nums text-[var(--muted)]")}>{row.seats}</td>
                    if (col.key === "health") return <td key={col.key} className={common}><div className={cn("flex items-center gap-2", col.align==="right" && "justify-end")}><div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--hover)]"><div className={cn("h-full rounded-full", row.health>=70?"bg-[#15803d]":row.health>=40?"bg-[#b45309]":"bg-[#b91c1c]")} style={{width:`${row.health}%`}} /></div><span className="w-8 text-right text-[12px] tabular-nums text-[var(--muted)]">{row.health}%</span></div></td>
                    if (col.key === "joined") return <td key={col.key} className={cn(common, "text-[var(--muted)]")}>{formatDate(row.joined)}</td>
                    const value = row[col.key]
                    return <td key={col.key} className={cn(common, "text-[var(--muted)]")}>{String(value)}</td>
                  })}
                  <td className={cn("border-b border-[var(--line)] bg-[var(--row)] px-2 text-right", rowPad)}>
                    <button type="button" className="grid size-8 place-items-center rounded-[8px] text-[var(--subtle)] opacity-0 transition group-hover:opacity-100 hover:bg-[var(--hover)] hover:text-[var(--text)] focus:opacity-100" aria-label={`More actions for ${row.name}`}>
                      <Ellipsis className="size-4" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="sticky bottom-0 left-0 z-[2] h-[42px] border-t border-[var(--line)] bg-[var(--head)] px-3.5 text-[12px] text-[var(--muted)]">{filtered.length} rows</td>
              {activeCols.map((col) => {
                const sticky = col.key === "name"
                let content: React.ReactNode = null
                if (col.key === "mrr") content = <span className="inline-flex items-center gap-2"><span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--subtle)]">Sum</span><span className="font-semibold text-[var(--text)]">{money(totals.mrr)}</span></span>
                if (col.key === "seats") content = <span className="inline-flex items-center gap-2"><span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--subtle)]">Sum</span><span className="font-semibold text-[var(--text)]">{totals.seats.toLocaleString()}</span></span>
                if (col.key === "health") content = <span className="inline-flex items-center gap-2"><span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--subtle)]">Avg</span><span className="font-semibold text-[var(--text)]">{totals.health}%</span></span>
                return <td key={col.key} className={cn("sticky bottom-0 z-[2] h-[42px] border-t border-[var(--line)] bg-[var(--head)] px-3.5 text-[12px] whitespace-nowrap", col.align==="right"?"text-right":"text-left", sticky && "left-11 z-[3] shadow-[inset_-1px_0_0_var(--line)]")}>{content}</td>
              })}
              <td className="sticky bottom-0 z-[2] h-[42px] border-t border-[var(--line)] bg-[var(--head)]"></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3 @min-[900px]:px-5">
        <div className="text-[13px] text-[var(--muted)] tabular-nums">
          <span className="font-medium text-[var(--text)]">{filtered.length ? start + 1 : 0}–{Math.min(start + perPage, filtered.length)}</span> of {filtered.length}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="hidden items-center gap-2 text-[13px] text-[var(--muted)] @min-[640px]:inline-flex">
            <span>Rows</span>
            <select value={perPage} onChange={(e)=>setPerPage(Number(e.target.value))} className="h-8 rounded-[8px] border border-[var(--line)] bg-[var(--panel)] px-2 text-[13px] text-[var(--text)]">
              {[13,25,50].map((n)=><option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-1">
            <button type="button" className="pg" disabled={safePage===1} onClick={()=>setPage((p)=>Math.max(1,p-1))} aria-label="Previous page"><ChevronLeft className="mx-auto size-4" /></button>
            {Array.from({length: Math.min(totalPages, 5)}, (_,i)=>i+1).map((n)=>(
              <button key={n} type="button" className="pg" data-on={n===safePage?"1":"0"} onClick={()=>setPage(n)}>{n}</button>
            ))}
            {totalPages>5 && <span className="px-1 text-[var(--subtle)]">…</span>}
            <button type="button" className="pg" disabled={safePage===totalPages} onClick={()=>setPage((p)=>Math.min(totalPages,p+1))} aria-label="Next page"><ChevronRight className="mx-auto size-4" /></button>
          </div>
        </div>
      </div>
    </section>
    </div>
  )
}
