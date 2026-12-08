// The pieces of an infographic saved as a picture. Drawn on the server by next/og, which
// knows flexbox and inline SVG but not CSS variables or grid, so the site's light colours are
// written out here. 1200 x 1350: the 4:5 shape social feeds show whole.

import { readFile } from "node:fs/promises";
import path from "node:path";

import type { ReactNode } from "react";

export const SIZE = { width: 1200, height: 1350 };

export const C = {
  paper: "#f8f7f6",
  card: "#ffffff",
  tint: "#f1efed",
  rule: "#e8e6e3",
  ink: "#171717",
  ink2: "#4a4a4a",
  ink3: "#6f6f6f",
  accent: "#f5293f",
  one: "#2a78d6", // series 1
  two: "#eb6834", // series 2
};

const FONT_DIR = path.join(process.cwd(), "public", "fonts");

export async function fonts() {
  const [regular, semibold] = await Promise.all([
    readFile(path.join(FONT_DIR, "Geist-Regular.ttf")),
    readFile(path.join(FONT_DIR, "Geist-SemiBold.ttf")),
  ]);
  return [
    { name: "Geist", data: regular, weight: 400 as const, style: "normal" as const },
    { name: "Geist", data: semibold, weight: 600 as const, style: "normal" as const },
  ];
}

/** The whole picture: a kicker and a title, the body, and where the numbers come from. */
export function Frame({
  kicker,
  title,
  sub,
  children,
}: {
  kicker: string;
  title: string;
  sub?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: C.paper,
        padding: "56px 64px",
        fontFamily: "Geist",
        color: C.ink,
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 22,
          fontWeight: 600,
          letterSpacing: 2,
          color: C.accent,
          textTransform: "uppercase",
        }}
      >
        {kicker}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 64,
          fontWeight: 600,
          letterSpacing: -1.5,
          marginTop: 10,
          lineHeight: 1.05,
        }}
      >
        {title}
      </div>
      {sub && (
        <div style={{ display: "flex", fontSize: 28, color: C.ink2, marginTop: 14, lineHeight: 1.35 }}>
          {sub}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, marginTop: 34, gap: 26 }}>
        {children}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 20,
          color: C.ink3,
          borderTop: `1px solid ${C.rule}`,
          paddingTop: 18,
        }}
      >
        <span style={{ display: "flex", fontWeight: 600, color: C.ink }}>Innings.</span>
        <span style={{ display: "flex" }}>Ball-by-ball data: Cricsheet (ODC-By)</span>
      </div>
    </div>
  );
}

/** A white card with a small heading. `side` cards share a row equally; others take their own height. */
export function Card({
  title,
  children,
  side = false,
}: {
  title: string;
  children: ReactNode;
  side?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flexGrow: side ? 1 : 0,
        flexBasis: side ? 0 : "auto",
        background: C.card,
        borderRadius: 20,
        padding: "24px 28px",
        gap: 14,
      }}
    >
      <div style={{ display: "flex", fontSize: 22, fontWeight: 600, color: C.ink2 }}>{title}</div>
      {children}
    </div>
  );
}

/** A row of big numbers with their names under them. */
export function Figures({ items }: { items: [label: string, value: string][] }) {
  return (
    <div style={{ display: "flex", gap: 14 }}>
      {items.map(([label, value]) => (
        <div
          key={label}
          style={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            flexBasis: 0,
            background: C.card,
            borderRadius: 20,
            padding: "22px 24px",
          }}
        >
          <div style={{ display: "flex", fontSize: 50, fontWeight: 600, letterSpacing: -1 }}>
            {value}
          </div>
          <div style={{ display: "flex", fontSize: 20, color: C.ink3, marginTop: 4 }}>{label}</div>
        </div>
      ))}
    </div>
  );
}

export interface BarItem {
  label: string;
  value: number;
  text: string; // the value as written at the bar's end
  faint?: boolean; // rests on too few balls
  color?: string;
}

/** Horizontal bars from one baseline, rounded at the data end, the value at the tip. */
/** Inner width of a full-width card, and of one of two cards side by side. */
export const FULL = 1016;
export const HALF = 473;

export function BarList({
  items,
  labelWidth = 230,
  width = FULL,
}: {
  items: BarItem[];
  labelWidth?: number;
  width?: number;
}) {
  const top = Math.max(...items.map((item) => item.value), 0) || 1;
  const track = width - labelWidth - 80; // room left for the value at the bar's end
  const fits = Math.floor(labelWidth / 10.5);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {items.map((item) => (
        <div
          key={item.label}
          style={{ display: "flex", alignItems: "center", opacity: item.faint ? 0.35 : 1 }}
        >
          <div
            style={{
              display: "flex",
              width: labelWidth,
              flexShrink: 0,
              fontSize: 20,
              color: C.ink2,
              whiteSpace: "nowrap",
              overflow: "hidden",
            }}
          >
            {item.label.length > fits ? `${item.label.slice(0, fits - 1)}…` : item.label}
          </div>
          <div style={{ display: "flex", flexGrow: 1, alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                width: Math.max(3, (Math.max(item.value, 0) / top) * track),
                height: 18,
                background: item.color ?? C.one,
                borderRadius: "0 5px 5px 0",
              }}
            />
            <div style={{ display: "flex", marginLeft: 10, fontSize: 21, fontWeight: 600 }}>
              {item.text}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** A measure over the years as a line, the first and last year named, the last value at its end. */
export function YearLine({
  points,
  text,
}: {
  points: { year: number; value: number; faint?: boolean }[];
  text: (value: number) => string;
}) {
  const [width, height] = [FULL, 170];
  const sorted = [...points].sort((a, b) => a.year - b.year);
  if (sorted.length < 2) return null;
  const [first, last] = [sorted[0].year, sorted[sorted.length - 1].year];
  const high = Math.max(...sorted.map((p) => p.value)) * 1.1 || 1;
  const px = (year: number) => 10 + ((year - first) / Math.max(1, last - first)) * (width - 110);
  const py = (value: number) => 10 + (1 - value / high) * (height - 40);
  const end = sorted[sorted.length - 1];
  return (
    <div style={{ display: "flex", position: "relative", width, height }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <line x1={10} x2={width - 100} y1={py(0)} y2={py(0)} stroke={C.rule} strokeWidth={1} />
        <polyline
          points={sorted.map((p) => `${px(p.year)},${py(p.value)}`).join(" ")}
          fill="none"
          stroke={C.one}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {sorted.map((p) => (
          <circle
            key={p.year}
            cx={px(p.year)}
            cy={py(p.value)}
            r={6}
            fill={C.one}
            fillOpacity={p.faint ? 0.35 : 1}
            stroke={C.card}
            strokeWidth={2}
          />
        ))}
      </svg>
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 0,
          top: height - 24,
          fontSize: 18,
          color: C.ink3,
        }}
      >
        {first}
      </div>
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: px(last) - 40,
          top: height - 24,
          fontSize: 18,
          color: C.ink3,
        }}
      >
        {last}
      </div>
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: px(last) + 12,
          top: py(end.value) - 14,
          fontSize: 21,
          fontWeight: 600,
        }}
      >
        {text(end.value)}
      </div>
    </div>
  );
}
