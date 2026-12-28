import { useId } from "react";
import {
  ArrowUpRight,
  AudioLines,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronsUpDown,
  CircleHelp,
  Download,
  Home,
  Layers,
  Mic,
  MoreHorizontal,
  Radio,
  Settings2,
  Users,
} from "lucide-react";

// Vector artwork keeps the demo sharp when the camera moves in.
const navigation = [
  [Home, "Overview"],
  [Mic, "Episodes"],
  [Users, "Audience"],
  [Radio, "Distribution"],
  [Layers, "Library"],
  [Settings2, "Settings"],
] as const;

const sources = [
  ["Spotify", 46, "#ff6034"],
  ["Apple Podcasts", 28, "#ffab76"],
  ["Web player", 17, "#a79bf1"],
  ["Other", 9, "#94a4b7"],
] as const;
const episodes = [
  ["The art of starting over", "Jun 26", "12,805", 95],
  ["Designing for silence", "Jun 19", "9,042", 72],
  ["A different kind of studio", "Jun 12", "7,614", 58],
] as const;
const markets = [
  ["United States", "41.2%", "#ff6034", 157],
  ["United Kingdom", "22.8%", "#ff9866", 92],
  ["India", "18.4%", "#a79bf1", 72],
  ["Germany", "9.6%", "#94a4b7", 39],
] as const;

const line =
  "M274 306 C294 305 304 274 325 280 S350 301 369 284 S395 244 418 258 S450 277 470 246 S495 208 515 217 S542 259 565 233 S591 187 610 206 S639 240 658 219 S675 189 696 181 S727 202 739 185 S759 162 770 156";
const muted = "var(--orbit-muted)";
const edge = "var(--orbit-edge)";
const paper = "var(--orbit-paper)";
const orange = "#ff6034";
const theme =
  "block text-[#222329] [--orbit-bg:#f7f7f8] [--orbit-edge:#e7e7ea] [--orbit-muted:#70717b] [--orbit-paper:#fff] dark:text-[#f5f5f6] dark:[--orbit-bg:#151517] dark:[--orbit-edge:#343438] dark:[--orbit-muted:#a4a4ae] dark:[--orbit-paper:#1e1e21]";

export type OrbitLayout = "desktop" | "tablet" | "mobile";

export const ORBIT_LAYOUT_SIZES: Record<
  OrbitLayout,
  { width: number; height: number }
> = {
  desktop: { width: 1120, height: 600 },
  tablet: { width: 820, height: 650 },
  mobile: { width: 390, height: 670 },
};

type LayoutTarget = {
  area: readonly [number, number, number, number];
  hotspot: readonly [number, number];
};

const layoutTargets: Record<
  Exclude<OrbitLayout, "desktop">,
  LayoutTarget[]
> = {
  tablet: [
    { area: [26, 74, 220, 48], hotspot: [232, 98] },
    { area: [26, 136, 768, 216], hotspot: [404, 217] },
    { area: [26, 364, 372, 154], hotspot: [104, 418] },
    { area: [410, 364, 384, 154], hotspot: [752, 420] },
    { area: [26, 530, 768, 100], hotspot: [150, 586] },
    { area: [526, 16, 268, 44], hotspot: [742, 38] },
  ],
  mobile: [
    { area: [16, 54, 358, 42], hotspot: [348, 75] },
    { area: [16, 148, 358, 150], hotspot: [200, 235] },
    { area: [16, 308, 358, 118], hotspot: [123, 382] },
    { area: [16, 436, 358, 102], hotspot: [326, 500] },
    { area: [16, 548, 358, 102], hotspot: [340, 562] },
    { area: [176, 102, 202, 36], hotspot: [339, 120] },
  ],
};

export function orbitTourTarget(
  layout: OrbitLayout,
  index: number,
  fallback: {
    area: readonly [number, number, number, number];
    hotspot?: readonly [number, number];
  },
): {
  area: readonly [number, number, number, number];
  hotspot?: readonly [number, number];
} {
  if (layout === "desktop") return fallback;
  const target = layoutTargets[layout][index];
  if (!target) return fallback;
  const { width, height } = ORBIT_LAYOUT_SIZES[layout];
  const [x, y, w, h] = target.area;
  return {
    area: [
      (x / width) * 100,
      (y / height) * 100,
      (w / width) * 100,
      (h / height) * 100,
    ],
    hotspot: [
      (target.hotspot[0] / width) * 100,
      (target.hotspot[1] / height) * 100,
    ],
  };
}

function OrbitMark({
  x,
  y,
  scale = 1,
}: {
  x: number;
  y: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g transform="translate(15 15) rotate(-35)" fill={orange}>
        {[-2, -1, 0, 1, 2].map((i) => (
          <rect
            key={i}
            x={i * 6 - 2.4}
            y={-15 + Math.abs(i) * 3}
            width="4.8"
            height={30 - Math.abs(i) * 6}
            rx="2.4"
          />
        ))}
      </g>
      <text x="39" y="23" fontSize="24" letterSpacing="-1" fontWeight="700">
        Orbit
      </text>
    </g>
  );
}

function OrbitDashboardDesktop() {
  const fill = useId();
  return (
    <svg
      viewBox="0 0 1120 600"
      width="100%"
      height="100%"
      fill="currentColor"
      fontSize="14"
      fontWeight="500"
      fontFamily="inherit"
      letterSpacing="-.25"
      className="block text-[#222329] [--orbit-bg:#f7f7f8] [--orbit-edge:#e7e7ea] [--orbit-muted:#70717b] [--orbit-paper:#fff] dark:text-[#f5f5f6] dark:[--orbit-bg:#151517] dark:[--orbit-edge:#343438] dark:[--orbit-muted:#a4a4ae] dark:[--orbit-paper:#1e1e21]"
    >
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={orange} stopOpacity=".3" />
          <stop offset="1" stopColor={orange} stopOpacity=".01" />
        </linearGradient>
      </defs>
      <rect width="1120" height="600" fill="var(--orbit-bg)" />
      <rect width="196" height="600" fill={paper} />
      <path d="M196 0V600" stroke={edge} />
      <g transform="translate(23 22)">
        <g transform="translate(15 15) rotate(-35)" fill={orange}>
          {[-2, -1, 0, 1, 2].map((i) => (
            <rect
              key={i}
              x={i * 6 - 2.4}
              y={-15 + Math.abs(i) * 3}
              width="4.8"
              height={30 - Math.abs(i) * 6}
              rx="2.4"
            />
          ))}
        </g>
        <text x="39" y="23" fontSize="24" letterSpacing="-1" fontWeight="700">
          Orbit
        </text>
      </g>
      <rect
        x="14"
        y="76"
        width="168"
        height="50"
        rx="10"
        stroke={edge}
        fill={paper}
      />
      <rect x="24" y="86" width="30" height="30" rx="6" fill="#23232a" />
      <AudioLines x="29" y="91" size="20" color="#ffa276" />
      <text x="63" y="106" fontWeight="600">
        Wavelength
      </text>
      <ChevronsUpDown x="158" y="94" size="14" color={muted} />
      <text x="25" y="166" fontSize="11" letterSpacing="1.4" fill={muted}>
        WORKSPACE
      </text>
      {navigation.map(([Icon, label], i) => (
        <g
          key={label}
          transform={`translate(14 ${180 + i * 42})`}
          color={i === 2 ? "var(--orbit-current)" : muted}
          className="[--orbit-current:#cd400e] dark:[--orbit-current:#ff875c]"
        >
          {i === 2 && (
            <rect width="168" height="37" rx="8" fill={orange} opacity=".12" />
          )}
          <Icon size="17" x="12" y="10" strokeWidth="1.8" />
          <text
            x="40"
            y="24"
            fill="currentColor"
            fontWeight={i === 2 ? 650 : 500}
          >
            {label}
          </text>
        </g>
      ))}
      <CircleHelp x="26" y="487" size="17" color={muted} />
      <text x="54" y="501" fill={muted}>
        Help center
      </text>
      <path d="M14 525H181" stroke={edge} />
      <circle cx="38" cy="562" r="17" fill="#fcd5ba" />
      <text
        x="38"
        y="567"
        fontSize="12"
        textAnchor="middle"
        fill="#79371c"
        fontWeight="650"
      >
        AK
      </text>
      <text x="65" y="558" fontWeight="600">
        Ari Kapoor
      </text>
      <text x="65" y="575" fontSize="12" fill={muted}>
        Producer
      </text>
      <MoreHorizontal x="157" y="553" size="18" color={muted} />
      <text x="222" y="51" fontSize="28" fontWeight="650" letterSpacing="-1.1">
        Audience
      </text>
      <rect
        x="836"
        y="21"
        width="146"
        height="36"
        rx="9"
        fill={paper}
        stroke={edge}
      />
      <CalendarDays x="849" y="31" size="16" />
      <text x="873" y="44" fontSize="13">
        Last 30 days
      </text>
      <ChevronDown x="958" y="32" size="14" />
      <rect x="992" y="21" width="102" height="36" rx="9" />
      <Download x="1006" y="31" size="16" color={paper} />
      <text x="1031" y="44" fill={paper}>
        Export
      </text>

      {[80, 405].map((y) => (
        <g key={y} fill={paper} stroke={edge}>
          <rect
            x="222"
            y={y}
            width="570"
            height={y === 80 ? 305 : 174}
            rx="15"
          />
          <rect
            x="812"
            y={y}
            width="282"
            height={y === 80 ? 305 : 174}
            rx="15"
          />
        </g>
      ))}
      <text x="244" y="114" fontSize="15" fontWeight="600">
        Unique listeners
      </text>
      <text x="243" y="158" fontSize="38" fontWeight="650" letterSpacing="-1.5">
        48,296
      </text>
      <rect
        x="380"
        y="133"
        width="74"
        height="24"
        rx="12"
        fill="#10b981"
        fillOpacity=".13"
      />
      <g className="text-emerald-700 dark:text-emerald-400">
        <ArrowUpRight x="387" y="138" size="14" />
        <text
          x="403"
          y="150"
          fontSize="12"
          fontWeight="650"
          fill="currentColor"
        >
          18.6%
        </text>
      </g>
      <g fontSize="12" fill={muted}>
        <path d="M556 109h16" stroke={orange} strokeWidth="2.4" />
        <text x="579" y="113">
          This month
        </text>
        <path
          d="M663 109h16"
          stroke={muted}
          strokeWidth="2"
          strokeDasharray="3 3"
        />
        <text x="686" y="113">
          Last month
        </text>
        {["6k", "4k", "2k", "0"].map((tick, i) => (
          <g key={tick}>
            <text x="244" y={199 + i * 46}>
              {tick}
            </text>
            <path
              d={`M274 ${195 + i * 46}H770`}
              stroke={edge}
              strokeDasharray={i === 3 ? "none" : "4 4"}
            />
          </g>
        ))}
        {[1, 6, 12, 18, 24, 30].map((day, i) => (
          <text key={day} x={286 + i * 92} y="361" textAnchor="middle">
            Jun {day}
          </text>
        ))}
      </g>
      <path
        d="M274 319 Q298 294 320 305 T373 302 T440 293 T498 275 T550 279 T615 259 T670 271 T718 245 T770 236"
        stroke={muted}
        opacity=".45"
        strokeDasharray="5 5"
        strokeWidth="2"
        fill="none"
      />
      <path d={line + " V333 H274 Z"} fill={`url(#${fill})`} />
      <path
        d={line}
        stroke={orange}
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M515 217V333" stroke={orange} strokeDasharray="3 3" />
      <circle
        cx="515"
        cy="217"
        r="6"
        fill={orange}
        stroke={paper}
        strokeWidth="2.5"
      />
      <rect x="463" y="175" width="104" height="28" rx="7" />
      <text x="515" y="193" fill={paper} textAnchor="middle" fontSize="12">
        Jun 15 · 5,042
      </text>

      <text x="834" y="114" fontSize="16" fontWeight="600">
        Listening apps
      </text>
      {sources.map(([label, value, color], i) => (
        <g key={label}>
          <circle
            cx="953"
            cy="204"
            r="61"
            fill="none"
            strokeWidth="19"
            stroke={color}
            transform="rotate(-90 953 204)"
            pathLength="100"
            strokeDasharray={`${value - 0.7} 100`}
            strokeDashoffset={
              -sources.slice(0, i).reduce((sum, s) => sum + s[1], 0)
            }
          />
          <g
            transform={`translate(${837 + (i % 2) * 121} ${310 + Math.floor(i / 2) * 39})`}
          >
            <circle r="4" fill={color} />
            <text x="11" y="-5" fontSize="12" fill={muted}>
              {label}
            </text>
            <text x="11" y="13" fontWeight="650">
              {value}%
            </text>
          </g>
        </g>
      ))}
      <BarChart3 x="941" y="178" size="24" color={muted} />
      <text x="953" y="225" fontSize="20" fontWeight="650" textAnchor="middle">
        82.1k
      </text>

      <text x="244" y="438" fontSize="16" fontWeight="600">
        Top episodes
      </text>
      <text x="528" y="438" fontSize="12" fill={muted}>
        Published
      </text>
      <text x="641" y="438" fontSize="12" fill={muted}>
        Plays
      </text>
      {episodes.map(([name, date, count, bar], i) => (
        <g key={name} transform={`translate(244 ${465 + 40 * i})`}>
          <rect
            y="-13"
            width="28"
            height="28"
            rx="6"
            fill={["#ff9a64", "#4b458b", "#224946"][i]}
          />
          {[0, 1, 2, 3].map((j) => (
            <ellipse
              key={j}
              cx={9 + j * 3.4}
              cy="1"
              rx={3 + i}
              ry={9 - j}
              transform={`rotate(${i * 38 - 35} 14 1)`}
              stroke={i === 0 ? "#562714" : "#fff"}
              fill="none"
            />
          ))}
          <text x="40" y="6">
            {name}
          </text>
          <text x="284" y="6" fill={muted}>
            {date}
          </text>
          <text x="397" y="6">
            {count}
          </text>
          <rect
            x="451"
            y="-2"
            width={bar * 0.75}
            height="6"
            rx="3"
            fill={orange}
            opacity={1 - i * 0.25}
          />
        </g>
      ))}
      <text x="834" y="438" fontSize="16" fontWeight="600">
        Top countries
      </text>
      {markets.map(([label, value, color, width], i) => (
        <g key={label} transform={`translate(834 ${463 + i * 30})`}>
          <rect
            y="-12"
            width={width}
            height="22"
            rx="4"
            fill={color}
            fillOpacity=".17"
          />
          <text x="7" y="4" fontSize="13">
            {label}
          </text>
          <text x="236" y="4" fontSize="13" textAnchor="end">
            {value}
          </text>
        </g>
      ))}
    </svg>
  );
}

function OrbitDashboardTablet() {
  const fill = useId();
  return (
    <svg
      viewBox="0 0 820 650"
      width="100%"
      height="100%"
      fill="currentColor"
      fontSize="14"
      fontWeight="500"
      fontFamily="inherit"
      letterSpacing="-.25"
      className={theme}
    >
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={orange} stopOpacity=".3" />
          <stop offset="1" stopColor={orange} stopOpacity=".01" />
        </linearGradient>
      </defs>
      <rect width="820" height="650" fill="var(--orbit-bg)" />
      <OrbitMark x={26} y={16} scale={0.9} />
      <text x="150" y="46" fontSize="24" fontWeight="650" letterSpacing="-1">
        Audience
      </text>
      <rect
        x="526"
        y="16"
        width="150"
        height="44"
        rx="10"
        fill={paper}
        stroke={edge}
      />
      <CalendarDays x="539" y="30" size="16" />
      <text x="562" y="43" fontSize="13">
        Last 30 days
      </text>
      <ChevronDown x="652" y="31" size="14" />
      <rect x="690" y="16" width="104" height="44" rx="10" />
      <Download x="702" y="30" size="16" color={paper} />
      <text x="727" y="43" fill={paper}>
        Export
      </text>

      <rect
        x="26"
        y="74"
        width="220"
        height="48"
        rx="10"
        stroke={edge}
        fill={paper}
      />
      <rect x="36" y="84" width="28" height="28" rx="6" fill="#23232a" />
      <AudioLines x="40" y="88" size="18" color="#ffa276" />
      <text x="72" y="102" fontWeight="600">
        Wavelength
      </text>
      <ChevronsUpDown x="222" y="91" size="14" color={muted} />

      <g fontSize="13">
        <text x="306" y="102" fill={muted}>
          Overview
        </text>
        <text x="390" y="102" fill={muted}>
          Episodes
        </text>
        <rect
          x="478"
          y="81"
          width="88"
          height="34"
          rx="9"
          fill={orange}
          opacity=".12"
        />
        <g className="[--orbit-current:#cd400e] dark:[--orbit-current:#ff875c]">
          <text
            x="522"
            y="102"
            textAnchor="middle"
            fontWeight="650"
            fill="var(--orbit-current)"
          >
            Audience
          </text>
        </g>
        <text x="590" y="102" fill={muted}>
          Distribution
        </text>
        <text x="690" y="102" fill={muted}>
          Library
        </text>
      </g>

      <rect
        x="26"
        y="136"
        width="768"
        height="216"
        rx="15"
        fill={paper}
        stroke={edge}
      />
      <text x="46" y="164" fontSize="15" fontWeight="600">
        Unique listeners
      </text>
      <text x="45" y="204" fontSize="36" fontWeight="650" letterSpacing="-1.4">
        48,296
      </text>
      <rect
        x="184"
        y="178"
        width="72"
        height="24"
        rx="12"
        fill="#10b981"
        fillOpacity=".13"
      />
      <g className="text-emerald-700 dark:text-emerald-400">
        <ArrowUpRight x="191" y="183" size="14" />
        <text
          x="207"
          y="195"
          fontSize="12"
          fontWeight="650"
          fill="currentColor"
        >
          18.6%
        </text>
      </g>
      <g fontSize="11.5" fill={muted}>
        <path d="M560 158h14" stroke={orange} strokeWidth="2.4" />
        <text x="580" y="162">
          This month
        </text>
        <path
          d="M656 158h14"
          stroke={muted}
          strokeWidth="2"
          strokeDasharray="3 3"
        />
        <text x="676" y="162">
          Last month
        </text>
      </g>
      {["6k", "4k", "2k", "0"].map((tick, i) => (
        <g key={tick}>
          <text x="52" y={211 + i * 20.3} fontSize="11" fill={muted}>
            {tick}
          </text>
          <path
            d={`M82 ${207 + i * 20.3}H744`}
            stroke={edge}
            strokeDasharray={i === 3 ? "none" : "4 4"}
          />
        </g>
      ))}
      {[1, 6, 12, 18, 24, 30].map((day, i) => (
        <text
          key={day}
          x={[98, 221, 344, 467, 589, 712][i]}
          y="288"
          fontSize="11"
          fill={muted}
          textAnchor="middle"
        >
          Jun {day}
        </text>
      ))}
      <g transform="translate(82 190) scale(1.33468 .44068) translate(-274 -156)">
        <path d={line + " V333 H274 Z"} fill={`url(#${fill})`} />
        <path
          d="M274 319 Q298 294 320 305 T373 302 T440 293 T498 275 T550 279 T615 259 T670 271 T718 245 T770 236"
          stroke={muted}
          opacity=".45"
          strokeDasharray="5 5"
          strokeWidth="2"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={line}
          stroke={orange}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M515 217V333"
          stroke={orange}
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
      </g>
      <circle
        cx="403.7"
        cy="216.9"
        r="5.5"
        fill={orange}
        stroke={paper}
        strokeWidth="2.5"
      />
      <rect x="346" y="170" width="116" height="24" rx="7" />
      <text x="404" y="186" fill={paper} textAnchor="middle" fontSize="11.5">
        Jun 15 · 5,042
      </text>

      <rect
        x="26"
        y="364"
        width="372"
        height="154"
        rx="15"
        fill={paper}
        stroke={edge}
      />
      <text x="46" y="390" fontSize="15" fontWeight="600">
        Listening apps
      </text>
      {sources.map(([label, value, color], i) => (
        <g key={label}>
          <circle
            cx="104"
            cy="462"
            r="42"
            fill="none"
            strokeWidth="13"
            stroke={color}
            transform="rotate(-90 104 462)"
            pathLength="100"
            strokeDasharray={`${value - 0.7} 100`}
            strokeDashoffset={
              -sources.slice(0, i).reduce((sum, s) => sum + s[1], 0)
            }
          />
          <g
            transform={`translate(${182 + (i % 2) * 100} ${452 + Math.floor(i / 2) * 38})`}
          >
            <circle r="4" fill={color} />
            <text x="11" y="-5" fontSize="11" fill={muted}>
              {label}
            </text>
            <text x="11" y="13" fontWeight="650" fontSize="13">
              {value}%
            </text>
          </g>
        </g>
      ))}
      <BarChart3 x="93" y="442" size="22" color={muted} />
      <text x="104" y="478" fontSize="15" fontWeight="650" textAnchor="middle">
        82.1k
      </text>

      <rect
        x="410"
        y="364"
        width="384"
        height="154"
        rx="15"
        fill={paper}
        stroke={edge}
      />
      <text x="430" y="390" fontSize="15" fontWeight="600">
        Top episodes
      </text>
      <text x="620" y="390" fontSize="11" fill={muted}>
        Published
      </text>
      <text x="678" y="390" fontSize="11" fill={muted}>
        Plays
      </text>
      {episodes.map(([name, date, count, bar], i) => (
        <g key={name} transform={`translate(430 ${420 + 38 * i})`}>
          <rect
            y="-12"
            width="24"
            height="24"
            rx="5"
            fill={["#ff9a64", "#4b458b", "#224946"][i]}
          />
          {[0, 1, 2, 3].map((j) => (
            <ellipse
              key={j}
              cx={8 + j * 2.8}
              cy="0"
              rx={2.4 + i * 0.8}
              ry={7.5 - j * 0.8}
              transform={`rotate(${i * 38 - 35} 12 0)`}
              stroke={i === 0 ? "#562714" : "#fff"}
              fill="none"
            />
          ))}
          <text x="32" y="4" fontSize="12">
            {name}
          </text>
          <text x="192" y="4" fontSize="11" fill={muted}>
            {date}
          </text>
          <text x="248" y="4" fontSize="12">
            {count}
          </text>
          <rect
            x="294"
            y="-3"
            width={bar * 0.6}
            height="6"
            rx="3"
            fill={orange}
            opacity={1 - i * 0.25}
          />
        </g>
      ))}

      <rect
        x="26"
        y="530"
        width="768"
        height="100"
        rx="15"
        fill={paper}
        stroke={edge}
      />
      <text x="46" y="556" fontSize="15" fontWeight="600">
        Top countries
      </text>
      {markets.map(([label, value, color, width], i) => {
        const x = 48 + i * 180;
        return (
          <g key={label}>
            <text x={x} y="588" fontSize="12" fill={muted}>
              {label}
            </text>
            <text
              x={x + 164}
              y="588"
              fontSize="12.5"
              fontWeight="650"
              textAnchor="end"
            >
              {value}
            </text>
            <rect
              x={x}
              y="598"
              width={(width / 157) * 164}
              height="6"
              rx="3"
              fill={color}
            />
          </g>
        );
      })}
    </svg>
  );
}

function OrbitDashboardMobile() {
  const fill = useId();
  return (
    <svg
      viewBox="0 0 390 670"
      width="100%"
      height="100%"
      fill="currentColor"
      fontSize="14"
      fontWeight="500"
      fontFamily="inherit"
      letterSpacing="-.25"
      className={theme}
    >
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={orange} stopOpacity=".3" />
          <stop offset="1" stopColor={orange} stopOpacity=".01" />
        </linearGradient>
      </defs>
      <rect width="390" height="670" fill="var(--orbit-bg)" />
      <OrbitMark x={16} y={12} scale={0.78} />
      <circle cx="362" cy="28" r="14" fill="#fcd5ba" />
      <text
        x="362"
        y="32"
        fontSize="10"
        textAnchor="middle"
        fill="#79371c"
        fontWeight="650"
      >
        AK
      </text>

      <rect
        x="16"
        y="54"
        width="358"
        height="42"
        rx="10"
        stroke={edge}
        fill={paper}
      />
      <rect x="26" y="62" width="26" height="26" rx="6" fill="#23232a" />
      <AudioLines x="30" y="66" size="17" color="#ffa276" />
      <text x="60" y="80" fontWeight="600">
        Wavelength
      </text>
      <ChevronsUpDown x="350" y="68" size="14" color={muted} />

      <text x="16" y="132" fontSize="22" fontWeight="650" letterSpacing="-.9">
        Audience
      </text>
      <rect
        x="178"
        y="104"
        width="118"
        height="32"
        rx="8"
        fill={paper}
        stroke={edge}
      />
      <CalendarDays x="188" y="113" size="13" />
      <text x="206" y="124" fontSize="11">
        Last 30 days
      </text>
      <ChevronDown x="280" y="114" size="12" />
      <rect x="304" y="104" width="70" height="32" rx="8" />
      <Download x="312" y="113" size="13" color={paper} />
      <text x="328" y="124" fontSize="11" fill={paper}>
        Export
      </text>

      <rect
        x="16"
        y="148"
        width="358"
        height="150"
        rx="12"
        fill={paper}
        stroke={edge}
      />
      <text x="32" y="172" fontSize="13" fontWeight="600">
        Unique listeners
      </text>
      <text x="32" y="212" fontSize="30" fontWeight="650" letterSpacing="-1.2">
        48,296
      </text>
      <rect
        x="152"
        y="188"
        width="62"
        height="20"
        rx="10"
        fill="#10b981"
        fillOpacity=".13"
      />
      <g className="text-emerald-700 dark:text-emerald-400">
        <ArrowUpRight x="158" y="192" size="12" />
        <text
          x="172"
          y="203"
          fontSize="11"
          fontWeight="650"
          fill="currentColor"
        >
          18.6%
        </text>
      </g>
      <g fontSize="9.5" fill={muted}>
        <path d="M252 164h10" stroke={orange} strokeWidth="2" />
        <text x="266" y="167">
          This month
        </text>
      </g>
      {["6k", "4k", "2k", "0"].map((tick, i) => (
        <g key={tick}>
          <text x="32" y={231.5 + i * 12.5} fontSize="9" fill={muted}>
            {tick}
          </text>
          <path
            d={`M54 ${228.5 + i * 12.5}H354`}
            stroke={edge}
            strokeDasharray={i === 3 ? "none" : "3 3"}
          />
        </g>
      ))}
      {[1, 6, 12, 18, 24, 30].map((day, i) => (
        <text
          key={day}
          x={[61, 117, 173, 228, 284, 340][i]}
          y="281"
          fontSize="9"
          fill={muted}
          textAnchor="middle"
        >
          Jun {day}
        </text>
      ))}
      <g transform="translate(54 218) scale(.60484 .27119) translate(-274 -156)">
        <path d={line + " V333 H274 Z"} fill={`url(#${fill})`} />
        <path
          d="M274 319 Q298 294 320 305 T373 302 T440 293 T498 275 T550 279 T615 259 T670 271 T718 245 T770 236"
          stroke={muted}
          opacity=".45"
          strokeDasharray="5 5"
          strokeWidth="2"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={line}
          stroke={orange}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M515 217V333"
          stroke={orange}
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
      </g>
      <circle
        cx="199.8"
        cy="234.5"
        r="4"
        fill={orange}
        stroke={paper}
        strokeWidth="2"
      />

      <rect
        x="16"
        y="308"
        width="358"
        height="118"
        rx="12"
        fill={paper}
        stroke={edge}
      />
      <text x="32" y="332" fontSize="13" fontWeight="600">
        Listening apps
      </text>
      {sources.map(([label, value, color], i) => (
        <g key={label}>
          <circle
            cx="84"
            cy="384"
            r="32"
            fill="none"
            strokeWidth="11"
            stroke={color}
            transform="rotate(-90 84 384)"
            pathLength="100"
            strokeDasharray={`${value - 0.7} 100`}
            strokeDashoffset={
              -sources.slice(0, i).reduce((sum, s) => sum + s[1], 0)
            }
          />
          <g
            transform={`translate(${146 + (i % 2) * 106} ${368 + Math.floor(i / 2) * 36})`}
          >
            <circle r="3.5" fill={color} />
            <text x="10" y="-4" fontSize="10.5" fill={muted}>
              {label}
            </text>
            <text x="10" y="12" fontSize="12" fontWeight="650">
              {value}%
            </text>
          </g>
        </g>
      ))}
      <BarChart3 x="74" y="366" size="20" color={muted} />
      <text x="84" y="400" fontSize="14" fontWeight="650" textAnchor="middle">
        82.1k
      </text>

      <rect
        x="16"
        y="436"
        width="358"
        height="102"
        rx="12"
        fill={paper}
        stroke={edge}
      />
      <text x="32" y="458" fontSize="13" fontWeight="600">
        Top episodes
      </text>
      <text x="206" y="458" fontSize="10" fill={muted}>
        Published
      </text>
      <text x="262" y="458" fontSize="10" fill={muted}>
        Plays
      </text>
      {episodes.map(([name, date, count, bar], i) => (
        <g key={name} transform={`translate(30 ${478 + 22 * i})`}>
          <rect
            y="-10"
            width="20"
            height="20"
            rx="5"
            fill={["#ff9a64", "#4b458b", "#224946"][i]}
          />
          {[0, 1, 2, 3].map((j) => (
            <ellipse
              key={j}
              cx={8 + j * 2.4}
              cy="0"
              rx={2.2 + i * 0.5}
              ry={6 - j * 0.7}
              transform={`rotate(${i * 38 - 35} 10 0)`}
              stroke={i === 0 ? "#562714" : "#fff"}
              fill="none"
            />
          ))}
          <text x="27" y="4" fontSize="11.5">
            {name}
          </text>
          <text x="176" y="4" fontSize="10" fill={muted}>
            {date}
          </text>
          <text x="232" y="4" fontSize="11">
            {count}
          </text>
          <rect
            x="272"
            y="-2"
            width={bar * 0.52}
            height="5"
            rx="2.5"
            fill={orange}
            opacity={1 - i * 0.25}
          />
        </g>
      ))}

      <rect
        x="16"
        y="548"
        width="358"
        height="102"
        rx="12"
        fill={paper}
        stroke={edge}
      />
      <text x="32" y="572" fontSize="13" fontWeight="600">
        Top countries
      </text>
      {markets.map(([label, value, color], i) => (
        <g
          key={label}
          transform={`translate(${30 + (i % 2) * 168} ${588 + Math.floor(i / 2) * 27})`}
        >
          <rect width="160" height="24" rx="5" fill={color} fillOpacity=".17" />
          <text x="7" y="16" fontSize="11">
            {label}
          </text>
          <text x="152" y="16" fontSize="11" textAnchor="end">
            {value}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function OrbitDashboard({
  layout = "desktop",
}: {
  layout?: OrbitLayout;
}) {
  if (layout === "tablet") return <OrbitDashboardTablet />;
  if (layout === "mobile") return <OrbitDashboardMobile />;
  return <OrbitDashboardDesktop />;
}
