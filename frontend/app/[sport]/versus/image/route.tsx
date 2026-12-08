// Head-to-head as a picture: the verdict, the headline numbers, how the balls went, and the
// split by phase or format.

import { ImageResponse } from "next/og";

import { BarList, C, Card, Figures, Frame, SIZE, fonts } from "@/components/infographics/image";
import { type Versus, v1, written } from "@/lib/v1";

export async function GET(request: Request) {
  const given = new URL(request.url).searchParams;
  const duel = await v1<Versus>("head-to-head", {
    batter: given.get("batter") ?? "",
    bowler: given.get("bowler") ?? "",
    fmt: given.get("fmt") ?? "",
  });
  const wickets = duel.outcomes.rows.find((row) => row.key === "wickets")?.n ?? 0;
  const split = duel.parts[0];
  const y = split.chart.y ?? "sr";
  return new ImageResponse(
    <Frame
      kicker={`Head-to-head${duel.fmt ? ` · ${duel.fmt}` : ""}`}
      title={`${duel.batter.name} v ${duel.bowler.name}`}
      sub={duel.verdict}
    >
      <Figures
        items={[
          ["Balls", written(duel.columns, "balls", Number(duel.total.balls))],
          ["Runs", written(duel.columns, "runs", Number(duel.total.runs))],
          ["Wickets", String(wickets)],
          ["Strike rate", written(duel.columns, "sr", Number(duel.total.sr))],
        ]}
      />
      <Card title="How the balls went">
        <BarList
          labelWidth={220}
          items={duel.outcomes.rows.map((row) => ({
            label: String(row.label),
            value: Number(row.n),
            text: written([], "n", Number(row.n)),
            color: row.side === "bowler" ? C.two : C.one,
          }))}
        />
        <div style={{ display: "flex", gap: 24, fontSize: 19, color: C.ink3 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: C.two }}
            />
            {duel.bowler.name}&rsquo;s balls
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: C.one }}
            />
            {duel.batter.name}&rsquo;s runs
          </span>
        </div>
      </Card>
      <Card title={`${split.title} · ${split.chart.y_label}`}>
        <BarList
          items={split.rows
            .filter((row) => typeof row[y] === "number")
            .map((row) => ({
              label: String(row[split.chart.x]),
              value: Number(row[y]),
              text: written(split.columns, y, Number(row[y])),
              faint: Number(row.balls) < (split.chart.faint_below ?? 0),
            }))}
        />
      </Card>
    </Frame>,
    { ...SIZE, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
