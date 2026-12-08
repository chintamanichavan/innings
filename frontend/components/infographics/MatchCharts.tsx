// A match drawn three ways, as a broadcast would: the worm (runs as overs pass), the
// Manhattan (runs in each over, wickets marked) and the swing (one side's win chance, ball
// by ball, with the balls that turned it numbered). The side batting first is always
// series 1 and the other side series 2, so a team keeps its colour across all three.

"use client";

import { Svg, useWidth } from "@/components/charts/base";
import { num, pct } from "@/lib/format";
import { identity } from "@/lib/teams";
import { tip } from "@/lib/toast";
import type { Story, StoryInnings } from "@/lib/v1";

const colorOf = (story: Story, team: string) =>
  team === story.match.team1 ? "var(--series-1)" : "var(--series-2)";

const ordinal = (n: number) => ["", "1st", "2nd", "3rd", "4th"][n] ?? `${n}th`;

/** Runs as overs pass: one line per innings, named at its end. */
export function Worm({ story }: { story: Story }) {
  const [box, width] = useWidth();
  const height = 240;
  const [left, right, top, bottom] = [40, 92, 12, height - 26];
  const overs = Math.max(...story.innings.map((one) => one.by_over.length), 1);
  const most = Math.max(...story.innings.map((one) => one.runs), 1) * 1.05;
  const px = (over: number) => left + (over / overs) * (width - left - right);
  const py = (runs: number) => bottom - (runs / most) * (bottom - top);
  const test = story.innings.length > 2;
  const ticks = [0, Math.round(most / 2 / 10) * 10, Math.round(most / 10) * 10];
  return (
    <div ref={box} className="chart">
      {width > 0 && (
        <Svg width={width} height={height} label="Runs as the overs passed">
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="grid" x1={left} x2={width - right} y1={py(tick)} y2={py(tick)} />
              <text className="tick" x={left - 6} y={py(tick) + 4} textAnchor="end">
                {num(tick)}
              </text>
            </g>
          ))}
          <text className="tick" x={width - right} y={height - 6} textAnchor="end">
            {overs} overs
          </text>
          {story.innings.map((one) => {
            const points = [
              `${px(0)},${py(0)}`,
              ...one.by_over.map((o) => `${px(o.over)},${py(o.score)}`),
            ];
            const end = one.by_over[one.by_over.length - 1];
            const later = test && one.number > 2;
            return (
              <g key={one.number} opacity={later ? 0.6 : 1}>
                <polyline
                  className="line draw"
                  pathLength={1}
                  points={points.join(" ")}
                  stroke={colorOf(story, one.team)}
                />
                {one.by_over
                  .filter((o) => o.wickets > 0)
                  .map((o) => (
                    <g
                      key={o.over}
                      {...tip(
                        `${one.team}, over ${o.over}`,
                        `${o.score} after the over · ${o.wickets} down in it`,
                      )}
                    >
                      <circle cx={px(o.over)} cy={py(o.score)} r={10} fill="transparent" />
                      <circle
                        className="dot"
                        cx={px(o.over)}
                        cy={py(o.score)}
                        r={4}
                        fill={colorOf(story, one.team)}
                      />
                    </g>
                  ))}
                {end && (
                  <text className="tick v" x={px(end.over) + 8} y={py(end.score) + 4}>
                    {identity(one.team).code}
                    {test ? ` ${ordinal(one.number)}` : ""} {one.runs}/{one.wickets}
                  </text>
                )}
              </g>
            );
          })}
        </Svg>
      )}
    </div>
  );
}

/** A column from the baseline at `bottom` up to `y`, rounded at its top. */
function columnPath(x: number, y: number, width: number, bottom: number, r: number) {
  const [left, right] = [`Q${x},${y} ${x + r},${y}`, `Q${x + width},${y} ${x + width},${y + r}`];
  return `M${x},${bottom}V${y + r}${left}H${x + width - r}${right}V${bottom}Z`;
}

/** Runs in each over of one innings: thin columns, a dot above an over that took a wicket. */
function ManhattanOne({
  story,
  one,
  overs,
  most,
}: {
  story: Story;
  one: StoryInnings;
  overs: number;
  most: number;
}) {
  const [box, width] = useWidth();
  const height = 110;
  const [left, top, bottom] = [30, 14, height - 18];
  const slot = (width - left) / overs;
  const column = Math.max(1, Math.min(18, slot - 2));
  const py = (runs: number) => bottom - (runs / most) * (bottom - top);
  return (
    <div ref={box} className="chart">
      {width > 0 && (
        <Svg width={width} height={height} label={`${one.team} runs in each over`}>
          <line className="axis" x1={left} x2={width} y1={bottom} y2={bottom} />
          <text className="tick" x={left - 6} y={py(most) + 4} textAnchor="end">
            {num(most)}
          </text>
          <text className="tick l" x={left} y={10}>
            {one.team}
            {story.innings.length > 2 ? `, ${ordinal(one.number)} innings` : ""}: {one.runs}/
            {one.wickets} ({one.overs} ov)
          </text>
          {one.by_over.map((o) => {
            const x = left + (o.over - 1) * slot + (slot - column) / 2;
            const y = py(o.runs);
            const r = Math.min(3, column / 2);
            return (
              <g
                key={o.over}
                {...tip(
                  `Over ${o.over}: ${o.runs} runs`,
                  o.wickets ? `${o.wickets} wicket${o.wickets > 1 ? "s" : ""}` : "",
                )}
              >
                <rect x={x - 1} y={top} width={column + 2} height={bottom - top} fill="transparent" />
                {o.runs > 0 && (
                  <path
                    className="bar up"
                    d={columnPath(x, y, column, bottom, r)}
                    fill={colorOf(story, one.team)}
                  />
                )}
                {o.wickets > 0 && (
                  <circle
                    cx={x + column / 2}
                    cy={y - 7}
                    r={3.5}
                    fill="var(--ink)"
                    stroke="var(--card)"
                    strokeWidth={2}
                  />
                )}
              </g>
            );
          })}
        </Svg>
      )}
    </div>
  );
}

export function Manhattan({ story }: { story: Story }) {
  const overs = Math.max(...story.innings.map((one) => one.by_over.length), 1);
  const most = Math.max(...story.innings.flatMap((one) => one.by_over.map((o) => o.runs)), 1);
  return (
    <div className="multiples">
      {story.innings.map((one) => (
        <ManhattanOne key={one.number} story={story} one={one} overs={overs} most={most} />
      ))}
    </div>
  );
}

/** The side batting first's win chance, ball by ball, with the turning balls numbered. */
export function Swing({ story }: { story: Story }) {
  const [box, width] = useWidth();
  const rows = story.swing.rows;
  const height = 230;
  const [left, right, top, bottom] = [40, 16, 14, height - 30];
  const last = rows[rows.length - 1]?.seq ?? 1;
  const px = (seq: number) => left + (seq / last) * (width - left - right);
  const py = (chance: number) => bottom - chance * (bottom - top);
  // Thin a long Test to about two points per pixel; the turning balls are drawn on their own.
  const step = Math.max(1, Math.floor(rows.length / Math.max(1, width * 2)));
  const line = rows.filter((_, index) => index % step === 0 || index === rows.length - 1);
  const starts = rows.filter((row, index) => index === 0 || rows[index - 1].innings !== row.innings);
  const turning = story.turning.rows;
  const path = line.map((row) => `${px(row.seq)},${py(row.wp1)}`).join(" ");
  return (
    <div ref={box} className="chart">
      {width > 0 && (
        <Svg width={width} height={height} label={`${story.match.team1}'s chance of winning`}>
          {[0, 0.5, 1].map((chance) => (
            <g key={chance}>
              <line
                className={chance === 0.5 ? "axis" : "grid"}
                x1={left}
                x2={width - right}
                y1={py(chance)}
                y2={py(chance)}
              />
              <text className="tick" x={left - 6} y={py(chance) + 4} textAnchor="end">
                {pct(chance)}
              </text>
            </g>
          ))}
          {starts.map((row) => (
            <g key={row.innings}>
              <line className="grid" x1={px(row.seq)} x2={px(row.seq)} y1={top} y2={bottom} />
              <text className="tick l" x={px(row.seq) + 4} y={height - 10}>
                {identity(story.innings.find((one) => one.number === row.innings)?.team ?? "").code}
                {story.innings.length > 2 ? ` ${ordinal(row.innings)}` : ""}
              </text>
            </g>
          ))}
          <polygon
            points={`${px(line[0].seq)},${py(0.5)} ${path} ${px(last)},${py(0.5)}`}
            fill="var(--series-1)"
            opacity={0.1}
          />
          <polyline className="line draw" pathLength={1} points={path} stroke="var(--series-1)" />
          {turning.map((ball, index) => {
            const after = rows.find((row) => row.seq === ball.seq);
            if (!after) return null;
            return (
              <g key={ball.seq} {...tip(`${index + 1}. ${ball.at} · ${ball.score}`, ball.text)}>
                <circle cx={px(ball.seq)} cy={py(after.wp1)} r={12} fill="transparent" />
                <circle
                  cx={px(ball.seq)}
                  cy={py(after.wp1)}
                  r={8}
                  fill="var(--ink)"
                  stroke="var(--card)"
                  strokeWidth={2}
                />
                <text x={px(ball.seq)} y={py(after.wp1) + 3.5} textAnchor="middle" className="pin">
                  {index + 1}
                </text>
              </g>
            );
          })}
        </Svg>
      )}
    </div>
  );
}

/** The turning balls in words, numbered as on the swing chart. */
export function Turning({ story }: { story: Story }) {
  return (
    <ol className="turning">
      {story.turning.rows.map((ball) => {
        const forFirst = ball.swing > 0;
        const side = forFirst ? story.match.team1 : story.match.team2;
        return (
          <li key={ball.seq}>
            <span className="sub">
              {ball.at} · {ball.score}
            </span>
            <b>{ball.text}</b>
            <span className="sub">
              {identity(side).code} +{Math.round(Math.abs(ball.swing) * 100)} points of win chance
            </span>
          </li>
        );
      })}
    </ol>
  );
}
