# Barcelona — Beyond the Stands | Route sitemap

Working IA, pending design sign-off. All editorial pages are accessible without WebGL; scenes are opt-in. No forced login. Home wordmark navigates to /.

```text
/
├── /explore                          Location index / accessible map
│   ├── /explore/stadium              Stadium overview
│   ├── /explore/stadium-exterior     Plaza & exterior
│   ├── /explore/concourse
│   ├── /explore/stands              Seat Explorer is embedded here or in scene
│   ├── /explore/pitchside            Touchline, technical area, dugouts
│   ├── /explore/hospitality
│   ├── /explore/behind-the-scenes    Subcollection landing
│   ├── /explore/dressing-room
│   ├── /explore/tunnel
│   ├── /explore/press-room
│   └── /explore/museum              Exhibition portal; shared archive links
├── /legacy
│   ├── /legacy/history
│   │   └── /legacy/history/[era]
│   ├── /legacy/stadium-evolution
│   ├── /legacy/honours
│   ├── /legacy/legends
│   │   └── /legacy/legends/[person]
│   ├── /legacy/managers
│   │   └── /legacy/managers/[person]
│   ├── /legacy/teams
│   │   └── /legacy/teams/[era]
│   ├── /legacy/la-masia
│   ├── /legacy/barca-femeni
│   ├── /legacy/other-sports
│   └── /legacy/future
├── /matchday                         Signature editorial and experience entry
│   ├── /matchday/supporters
│   └── /matchday/matches/[match]      Original historical/tactical story
├── /archive                          Searchable structured collection
│   ├── ?type=trophy|kit|memorabilia|document|photo|match
│   └── /archive/[exhibit]            Canonical object/content detail
├── /tour                             Guided and themed routes
│   └── /tour/[route]                 Intro, chapters, start/resume
├── /experience/[location]            Shared full-viewport renderer
│   └── ?mode=guided&tour=full        Optional guide state
└── /about
    ├── /about/credits
    ├── /about/accessibility
    └── /about/technology
```

Primary menu: Explore · Legacy · Matchday · Archive · Start tour. Utility: accessibility, language (if implemented), audio within immersive contexts. Progress is local and optional; no account necessary. Show only available routes in global navigation; future features may be documented but not misleadingly presented as working.

## Conceptual route graph — not a real-world blueprint

```mermaid
flowchart TD
    A[Home] --> B[Explore: map and location list]
    A --> C[Legacy: era, person, honours]
    A --> D[Matchday: chapter]
    A --> E[Archive: filter, search, inspect]
    A --> F[Tour routes]
    B --> G[Location detail]
    C --> H[Story and related items]
    E --> I[Exhibit detail]
    H --> I
    I --> G
    D --> J[Shared immersive experience]
    F --> J
    G --> J
    J --> K[Map, next/previous, exit]
    J --> L[Static accessible fallback]
    K --> G
    L --> G
```

## Guided route proposal

```mermaid
flowchart LR
    A[Arrival] --> B[Concourse]
    B --> C[Dressing room]
    C --> D[Tunnel]
    D --> E[Pitchside]
    E --> F[Stands and seat view]
    F --> G[Museum]
    G --> H[Complete / discover legacy]
```

Free exploration can select any available scene without being locked to the suggested route. Press-room and hospitality are optional branches. Previous/next, map jump, static fallback, exit/resume should always be available. Scene availability comes from a data registry; do not claim true physical connections or current museum layout without documented references.

## Route and content ownership

| Page type | Responsibilities |
|---|---|
| Explore location | Context, era/fidelity, entry, accessibility, linked places, associated content |
| Legacy article | Verified story, timeline, facts, related people, matches and objects |
| Archive index | Search, type/filter, relevant results, clear empty/loading states |
| Exhibit detail | Provenance, story, media/3D opt-in, item relationships |
| Tour route intro | Ordered available scenes, preferences, start/resume |
| Experience | Scene, renderer and safe interaction; presentation only, no duplicated historical dataset |
| About/credits | Independent project identity, sources, rights, technology and accessibility |

