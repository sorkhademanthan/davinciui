import { ImageResponse } from "next/og";

const fontSans = "Albert Sans, Arial, sans-serif";
const albertSans500 = fetch(
  "https://fonts.gstatic.com/s/albertsans/v4/i7dZIFdwYjGaAMFtZd_QA3xXSKZqhr-TenSHmZP_rA.ttf",
).then((res) => res.arrayBuffer());
const albertSans600 = fetch(
  "https://fonts.gstatic.com/s/albertsans/v4/i7dZIFdwYjGaAMFtZd_QA3xXSKZqhr-TenSHdZT_rA.ttf",
).then((res) => res.arrayBuffer());

const INK = "#F5F8FF";
const DEFAULT_TAGS = ["Tailwind CSS", "Framer Motion", "TypeScript"];

/** The DavinciUI leaf mark used across the app and component cards. */
function Mark({ size = 52, color = INK }: { size?: number; color?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="1421.6 1080 2213.4 2701"
      width={size}
      height={size}
      preserveAspectRatio="xMidYMid meet"
    >
      <g fill={color} transform="translate(0 5000) scale(1 -1)">
        <path d="M1520 3854 c0 -85 32 -241 71 -346 78 -211 206 -405 389 -588 129 -130 243 -221 415 -330 379 -241 496 -331 600 -465 175 -224 220 -471 128 -703 -14 -35 -23 -65 -21 -68 10 -10 170 121 242 197 126 134 207 282 264 486 25 91 27 111 27 288 -1 178 -2 197 -29 295 -49 177 -109 300 -207 425 -190 243 -495 395 -889 444 -47 6 -150 15 -230 21 -252 18 -379 51 -500 128 -71 45 -156 133 -210 216 -24 36 -44 66 -46 66 -2 0 -4 -30 -4 -66z" />
        <path d="M1424 2944 c3 -26 6 -424 6 -886 l0 -839 638 3 637 4 95 26 c98 27 150 47 150 57 0 3 -13 20 -28 36 -38 42 -289 321 -332 369 -19 22 -64 72 -100 111 -36 39 -162 178 -280 310 -561 623 -773 855 -783 855 -6 0 -7 -20 -3 -46z" />
      </g>
    </svg>
  );
}

function titleSizeFor(title: string) {
  if (title.length > 30) return 70;
  if (title.length > 22) return 78;
  if (title.length > 16) return 86;
  return 92;
}

export interface OgCardOptions {
  eyebrow: string;
  title: string;
  description?: string;
  tags?: string[];
  meta?: string;
  titleSize?: number;
}

/**
 * Shared branded social-share card: near-black stage, layered brand glows,
 * oversized mark watermark, logo + wordmark, accent eyebrow, headline and
 * a footer of tech pills. All vector/CSS so it never depends on remote assets.
 */
export async function renderOgCard(
  {
    eyebrow,
    title,
    description,
    tags = DEFAULT_TAGS,
    meta = "150+ components",
    titleSize,
  }: OgCardOptions,
  headers?: HeadersInit,
) {
  const [fontMedium, fontSemibold] = await Promise.all([
    albertSans500,
    albertSans600,
  ]);
  const resolvedTitleSize = titleSize ?? titleSizeFor(title);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#05070f",
        fontFamily: fontSans,
        backgroundImage:
          "linear-gradient(135deg, #05070f 0%, #0a1330 52%, #061a3c 100%)",
      }}
    >
      {/* Brand glows */}
      <div
        style={{
          position: "absolute",
          left: 520,
          top: -260,
          width: 940,
          height: 940,
          display: "flex",
          backgroundImage:
            "radial-gradient(circle, rgba(26,97,236,0.55) 0%, rgba(26,97,236,0) 62%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 840,
          top: 300,
          width: 700,
          height: 700,
          display: "flex",
          backgroundImage:
            "radial-gradient(circle, rgba(111,211,255,0.20) 0%, rgba(111,211,255,0) 65%)",
        }}
      />

      {/* Oversized mark watermark bleeding off the right edge */}
      <div
        style={{
          position: "absolute",
          left: 700,
          top: 20,
          width: 640,
          height: 640,
          display: "flex",
          opacity: 0.08,
        }}
      >
        <Mark size={620} color="#5AA2FF" />
      </div>

      {/* Left vignette keeps the headline crisp */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundImage:
            "linear-gradient(90deg, rgba(3,5,12,0.78) 0%, rgba(3,5,12,0.34) 40%, rgba(3,5,12,0) 68%)",
        }}
      />

      {/* Content */}
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: "76px 84px",
          justifyContent: "space-between",
        }}
      >
        {/* Top bar: logo + wordmark, domain */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                display: "flex",
                width: 54,
                height: 54,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Mark size={52} color={INK} />
            </div>
            <div
              style={{
                display: "flex",
                color: INK,
                fontSize: 36,
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: "-0.04em",
              }}
            >
              DavinciUI
            </div>
          </div>
          <div
            style={{
              display: "flex",
              color: "rgba(255,255,255,0.48)",
              fontSize: 24,
              fontWeight: 500,
              lineHeight: 1,
              letterSpacing: "-0.01em",
            }}
          >
            davinciui.com
          </div>
        </div>

        {/* Headline block */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: 900,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 22,
            }}
          >
            <div
              style={{
                display: "flex",
                width: 34,
                height: 4,
                borderRadius: 999,
                backgroundImage:
                  "linear-gradient(90deg, #6FB5FF 0%, #1A61EC 100%)",
              }}
            />
            <div
              style={{
                display: "flex",
                color: "rgba(255,255,255,0.68)",
                fontSize: 24,
                fontWeight: 500,
                lineHeight: 1,
                letterSpacing: "0.16em",
              }}
            >
              {eyebrow.toUpperCase()}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              color: INK,
              fontSize: resolvedTitleSize,
              fontWeight: 600,
              lineHeight: 0.98,
              letterSpacing: "-0.045em",
            }}
          >
            {title}
          </div>
          {description ? (
            <div
              style={{
                display: "flex",
                marginTop: 22,
                maxWidth: 760,
                color: "rgba(255,255,255,0.62)",
                fontSize: 26,
                fontWeight: 500,
                lineHeight: 1.35,
                letterSpacing: "-0.01em",
              }}
            >
              {description}
            </div>
          ) : null}
        </div>

        {/* Footer: tech pills + meta */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", gap: 12 }}>
            {tags.map((tag) => (
              <div
                key={tag}
                style={{
                  display: "flex",
                  alignItems: "center",
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.14)",
                  backgroundColor: "rgba(255,255,255,0.05)",
                  padding: "10px 20px",
                  color: "rgba(255,255,255,0.82)",
                  fontSize: 21,
                  fontWeight: 500,
                  lineHeight: 1,
                }}
              >
                {tag}
              </div>
            ))}
          </div>
          <div
            style={{
              display: "flex",
              color: "rgba(255,255,255,0.48)",
              fontSize: 22,
              fontWeight: 500,
              lineHeight: 1,
              letterSpacing: "-0.01em",
            }}
          >
            {meta}
          </div>
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers,
      fonts: [
        {
          name: "Albert Sans",
          data: fontMedium,
          style: "normal",
          weight: 500,
        },
        {
          name: "Albert Sans",
          data: fontSemibold,
          style: "normal",
          weight: 600,
        },
      ],
    },
  );
}

/**
 * Branded OG card for top-level pages. Keeps the original (eyebrow, title)
 * call signature while applying the shared card design.
 */
export function brandOgImage(
  eyebrow: string,
  title: string,
  headers?: HeadersInit,
) {
  return renderOgCard({ eyebrow, title, meta: "150+ components" }, headers);
}
