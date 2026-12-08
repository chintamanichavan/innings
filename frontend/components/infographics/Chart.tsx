// Draws any table the /v1 API sends, as the chart its hint names. The server chose the chart
// and the measure; this only lays out marks. Every chart has a table view and per-mark tips,
// and parts that rest on few balls are drawn faintly so they never look as sure as the rest.

"use client";

import { type ReactNode, useLayoutEffect, useState } from "react";

import { NARROW, Svg, useWidth } from "@/components/charts/base";
import { num } from "@/lib/format";
import { tip } from "@/lib/toast";
import { type Column, type Hint, type Row, written } from "@/lib/v1";

const ROW = 30; // height of one horizontal bar's row
const BAR = 14; // bar thickness: thin, never filling its row
const FAINT = 0.32;

const value = (row: Row, key: string) => {
  const found = row[key];
  return typeof found === "number" ? found : null;
};

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A bar from a baseline at `x0`, square there and rounded at its data end. */
function barPath(x0: number, y: number, length: number, height: number) {
  if (length <= 0) return "";
  const r = Math.min(4, length, height / 2);
  const x1 = x0 + length;
  const [top, end] = [`Q${x1},${y} ${x1},${y + r}`, `Q${x1},${y + height} ${x1 - r},${y + height}`];
  return `M${x0},${y}H${x1 - r}${top}V${y + height - r}${end}H${x0}Z`;
}

/** The mirror's bar runs left from the middle, so its rounded end is on the left. */
function leftBarPath(x0: number, y: number, length: number, height: number) {
  if (length <= 0) return "";
  const r = Math.min(4, length, height / 2);
  const x1 = x0 - length;
  const [top, end] = [`Q${x1},${y} ${x1},${y + r}`, `Q${x1},${y + height} ${x1 + r},${y + height}`];
  return `M${x0},${y}H${x1 + r}${top}V${y + height - r}${end}H${x0}Z`;
}

const isFaint = (hint: Hint, row: Row) =>
  !!hint.size && !!hint.faint_below && (value(row, hint.size) ?? 0) < hint.faint_below;

function sizeNote(hint: Hint, row: Row) {
  if (!hint.size) return "";
  if (hint.faint_note) return isFaint(hint, row) ? capitalised(hint.faint_note) : "";
  const size = value(row, hint.size) ?? 0;
  const few = isFaint(hint, row) ? " — too few to lean on" : "";
  return `${num(size)} balls${few}`;
}

/** Horizontal bars: ordered parts in their order, or ranked parts longest first. */
function Bars({ hint, columns, rows }: { hint: Hint; columns: Column[]; rows: Row[] }) {
  const [box, width] = useWidth();
  const y = hint.y ?? "";
  let shown = rows.filter((row) => value(row, y) != null);
  if (hint.kind === "rank") {
    shown = [...shown]
      .sort((a, b) => (value(b, y) ?? 0) - (value(a, y) ?? 0))
      .slice(0, hint.limit ?? 15);
  }
  const labelWidth = Math.min(170, Math.round(width * 0.38));
  const valueWidth = 56;
  const values = shown.map((row) => value(row, y) ?? 0);
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  // A signed measure (runs above expected) gets a zero line, with room for bars on both sides.
  const span = Math.max(1, width - labelWidth - valueWidth * (low < 0 ? 2 : 1));
  const scale = span / (high - low || 1);
  const zero = labelWidth + (low < 0 ? valueWidth : 0) + -low * scale;
  const height = shown.length * ROW;
  return (
    <div ref={box} className="chart">
      {width > 0 && (
        <Svg width={width} height={height} label={hint.y_label ?? ""}>
          {low < 0 && <line className="axis" x1={zero} x2={zero} y1={0} y2={height} />}
          {shown.map((row, index) => {
            const found = value(row, y) ?? 0;
            const length = Math.abs(found) * scale;
            const at = index * ROW + (ROW - BAR) / 2;
            const label = String(row[hint.x] ?? "");
            const fill =
              hint.side && row[hint.side] === "bowler" ? "var(--series-2)" : "var(--series-1)";
            return (
              <g
                key={label + index}
                opacity={isFaint(hint, row) ? FAINT : 1}
                {...tip(`${label}: ${written(columns, y, found)}`, sizeNote(hint, row))}
              >
                <rect x={0} y={index * ROW} width={width} height={ROW} fill="transparent" />
                <text x={0} y={at + BAR - 2} className="tick l">
                  {label.length > 26 ? `${label.slice(0, 25)}…` : label}
                </text>
                <path
                  className={found < 0 ? "bar l" : "bar"}
                  style={{ animationDelay: `${index * 40}ms` }}
                  d={found < 0 ? leftBarPath(zero, at, length, BAR) : barPath(zero, at, length, BAR)}
                  fill={fill}
                />
                <text
                  x={found < 0 ? zero - length - 6 : zero + length + 6}
                  y={at + BAR - 2}
                  textAnchor={found < 0 ? "end" : "start"}
                  className="tick v"
                >
                  {written(columns, y, found)}
                </text>
              </g>
            );
          })}
        </Svg>
      )}
    </div>
  );
}

/** A measure over the years: a 2px line, a dot per year, the last value named at the end. */
function Line({ hint, columns, rows }: { hint: Hint; columns: Column[]; rows: Row[] }) {
  const [box, width] = useWidth();
  const y = hint.y ?? "";
  const points = rows
    .filter((row) => value(row, y) != null)
    .map((row) => ({ year: Number(row[hint.x]), at: value(row, y) ?? 0, row }))
    .sort((a, b) => a.year - b.year);
  if (points.length < 2)
    return <Bars hint={{ ...hint, kind: "bars", x: hint.x }} columns={columns} rows={rows} />;
  const height = 200;
  const [left, right, top, bottom] = [40, 48, 14, height - 26];
  const low = Math.min(0, ...points.map((p) => p.at));
  const high = Math.max(...points.map((p) => p.at)) * 1.08 || 1;
  const first = points[0].year;
  const last = points[points.length - 1].year;
  const px = (year: number) =>
    left + ((year - first) / Math.max(1, last - first)) * (width - left - right);
  const py = (at: number) => bottom - ((at - low) / (high - low)) * (bottom - top);
  const ticks = [low, (low + high) / 2, high].map((tick) => Math.round(tick));
  const end = points[points.length - 1];
  return (
    <div ref={box} className="chart">
      {width > 0 && (
        <Svg width={width} height={height} label={`${hint.y_label} by year`}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="grid" x1={left} x2={width - right} y1={py(tick)} y2={py(tick)} />
              <text className="tick" x={left - 6} y={py(tick) + 4} textAnchor="end">
                {num(tick)}
              </text>
            </g>
          ))}
          {[first, last].map((year) => (
            <text key={year} className="tick" x={px(year)} y={height - 6} textAnchor="middle">
              {year}
            </text>
          ))}
          <polyline
            className="line draw"
            pathLength={1}
            points={points.map((p) => `${px(p.year)},${py(p.at)}`).join(" ")}
            stroke="var(--series-1)"
          />
          {points.map((p) => (
            <g key={p.year} {...tip(`${p.year}: ${written(columns, y, p.at)}`, sizeNote(hint, p.row))}>
              <circle cx={px(p.year)} cy={py(p.at)} r={12} fill="transparent" />
              <circle
                className="dot"
                cx={px(p.year)}
                cy={py(p.at)}
                r={4}
                fill="var(--series-1)"
                opacity={isFaint(hint, p.row) ? FAINT : 1}
              />
            </g>
          ))}
          <text className="tick v" x={px(end.year) + 8} y={py(end.at) + 4}>
            {written(columns, y, end.at)}
          </text>
        </Svg>
      )}
    </div>
  );
}

/** Two sides of one contest: the bowler's balls run left from the middle, the batter's right. */
function Mirror({ hint, rows, sides }: { hint: Hint; rows: Row[]; sides: [string, string] }) {
  const [box, width] = useWidth();
  const y = hint.y ?? "n";
  if (width > 0 && width < NARROW) {
    return (
      <div ref={box}>
        <Bars
          hint={{ ...hint, kind: "bars", y }}
          columns={[{ key: y, label: "", digits: 0 }]}
          rows={rows}
        />
      </div>
    );
  }
  const middle = width / 2;
  const span = middle - 70;
  const top = Math.max(...rows.map((row) => value(row, y) ?? 0)) || 1;
  const height = rows.length * ROW + 22;
  return (
    <div ref={box} className="chart">
      {width > 0 && (
        <Svg width={width} height={height} label="Each ball's outcome">
          <text className="tick" x={middle - 8} y={12} textAnchor="end">
            {sides[0]}
          </text>
          <text className="tick l" x={middle + 8} y={12}>
            {sides[1]}
          </text>
          {rows.map((row, index) => {
            const found = value(row, y) ?? 0;
            const length = (found / top) * span;
            const at = 22 + index * ROW + (ROW - BAR) / 2;
            const left = row[hint.side ?? "side"] === "bowler";
            const label = String(row[hint.x]);
            return (
              <g key={label} {...tip(`${label}: ${num(found)}`)}>
                <rect x={0} y={22 + index * ROW} width={width} height={ROW} fill="transparent" />
                <path
                  className={left ? "bar l" : "bar"}
                  d={
                    left
                      ? leftBarPath(middle - 1, at, length, BAR)
                      : barPath(middle + 1, at, length, BAR)
                  }
                  fill={left ? "var(--series-2)" : "var(--series-1)"}
                />
                <text
                  className="tick"
                  x={left ? middle - length - 8 : middle + length + 8}
                  y={at + BAR - 2}
                  textAnchor={left ? "end" : "start"}
                >
                  {label} {num(found)}
                </text>
              </g>
            );
          })}
          <line className="axis" x1={middle} x2={middle} y1={18} y2={height} />
        </Svg>
      )}
    </div>
  );
}

const RISE_MS = 700;

const rising = (found: number | null, done: number) => (found == null ? null : found * done);

/** How far a count-up has got, 0 to 1. Starts at 1, so the server and a reader who asks for
 * less motion see the final figures; in the browser it restarts from 0 before the first paint. */
function useRise(): number {
  const [done, setDone] = useState(1);
  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const part = Math.min(1, (now - start) / RISE_MS);
      setDone(1 - (1 - part) ** 3); // fast, then easing into the final figure
      if (part < 1) frame = requestAnimationFrame(step);
    };
    setDone(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);
  return done;
}

/** One line of numbers as big figures, counting up as they appear. */
export function Tiles({
  keys,
  columns,
  row,
  labels = {},
}: {
  keys: string[];
  columns: Column[];
  row: Row;
  labels?: Record<string, string>;
}) {
  const done = useRise();
  return (
    <div className="tiles figures">
      {keys.map((key) => (
        <div key={key} className="tile">
          <b>{written(columns, key, rising(value(row, key), done))}</b>
          <span>{labels[key] ?? columns.find((one) => one.key === key)?.label ?? key}</span>
        </div>
      ))}
    </div>
  );
}

function Table({ columns, rows, x }: { columns: Column[]; rows: Row[]; x: string }) {
  const shown = columns.filter((column) => column.key !== x);
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th className="l" />
            {shown.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td className="l">{String(row[x] ?? "")}</td>
              {shown.map((column) => (
                <td key={column.key}>{written(columns, column.key, value(row, column.key))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ChartProps {
  title?: string;
  hint: Hint;
  columns: Column[];
  rows: Row[];
  total?: Row;
  sides?: [string, string]; // mirror: the two sides' names
  note?: ReactNode;
  wide?: boolean; // span the whole grid row
}

/** A titled card: the chart its hint names, a line on what is faint, and a table view. */
export function Chart({ title, hint, columns, rows, total, sides, note, wide }: ChartProps) {
  const [asTable, setAsTable] = useState(false);
  if (hint.kind === "tiles") {
    return total ? (
      <Tiles keys={hint.keys ?? []} labels={hint.labels} columns={columns} row={total} />
    ) : null;
  }
  if (!rows.length) return null;
  const shareColumns =
    hint.kind === "share" ? [{ key: "share", label: "Share", digits: 0 }, ...columns] : columns;
  const tableColumns =
    hint.kind === "share" ? [{ key: "n", label: "Times", digits: 0 }, ...shareColumns] : columns;
  const anyFaint = rows.some((row) => isFaint(hint, row));
  let drawn: ReactNode;
  if (hint.kind === "line") drawn = <Line hint={hint} columns={columns} rows={rows} />;
  else if (hint.kind === "mirror") drawn = <Mirror hint={hint} rows={rows} sides={sides ?? ["", ""]} />;
  else
    drawn = (
      <Bars
        hint={hint.kind === "share" ? { ...hint, kind: "rank" } : hint}
        columns={shareColumns}
        rows={rows}
      />
    );
  return (
    <section className={wide ? "infocard wide" : "infocard"}>
      <header>
        {title && <h3>{title}</h3>}
        {hint.y_label && hint.kind !== "mirror" && hint.kind !== "share" && (
          <span className="sub">{hint.y_label}</span>
        )}
        <button className="link" onClick={() => setAsTable(!asTable)}>
          {asTable ? "Chart" : "Table"}
        </button>
      </header>
      {asTable ? <Table columns={tableColumns} rows={rows} x={hint.x} /> : drawn}
      {(note || (anyFaint && !asTable)) && (
        <p className="note">
          {anyFaint &&
            (hint.faint_note
              ? `Faded: ${hint.faint_note}. `
              : `Faded: under ${hint.faint_below} balls, too few to lean on. `)}
          {note}
        </p>
      )}
    </section>
  );
}
