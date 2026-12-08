// The player card as a picture: headline numbers, the format's phase and type splits, and
// how they get out. Same /v1 answer as the page.

import { ImageResponse } from "next/og";

import {
  BarList,
  Card,
  Figures,
  Frame,
  HALF,
  SIZE,
  YearLine,
  fonts,
} from "@/components/infographics/image";
import { type Glance, type Part, v1, written } from "@/lib/v1";

const bars = (part: Part) => {
  const y = part.chart.y ?? "";
  const limit = part.chart.kind === "rank" ? (part.chart.limit ?? 8) : 8;
  return part.rows
    .filter((row) => typeof row[y] === "number")
    .slice(0, limit)
    .map((row) => ({
      label: String(row[part.chart.x]),
      value: Number(row[y]),
      text: written(part.columns, y, Number(row[y])),
      faint: Number(row[part.chart.size ?? ""] ?? 0) < (part.chart.faint_below ?? 0),
    }));
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sport: string; id: string }> },
) {
  const { id } = await params;
  const fmt = new URL(request.url).searchParams.get("fmt") ?? "";
  const card = await v1<Glance>(`players/${id}/glance`, { fmt });
  const role = card.roles.bat ? "bat" : "bowl";
  const part = card.roles[role]!;
  const keys = (part.chart.keys ?? []).filter((key) => key !== "wpa").slice(0, 4);
  const [phase, against, years] = part.parts;
  const yearKey = years.chart.y ?? "";
  const out = part.out.rows.slice(0, 5).map((row) => ({
    label: String(row.label),
    value: Number(row.share),
    text: `${Math.round(Number(row.share) * 100)}%`,
  }));
  return new ImageResponse(
    <Frame kicker={`At a glance · ${card.fmt}`} title={card.player.name} sub={part.title}>
      <Figures
        items={keys.map((key) => [
          part.chart.labels?.[key] ?? key,
          written(part.columns, key, Number(part.total[key])),
        ])}
      />
      <Card title={`${phase.title} · ${phase.chart.y_label}`}>
        <BarList items={bars(phase)} labelWidth={300} />
      </Card>
      <div style={{ display: "flex", gap: 14 }}>
        <Card side title={`${against.title} · ${against.chart.y_label}`}>
          <BarList items={bars(against)} labelWidth={200} width={HALF} />
        </Card>
        <Card side title={part.out.title}>
          <BarList items={out} labelWidth={190} width={HALF} />
        </Card>
      </div>
      <Card title={`${years.title} · ${years.chart.y_label}`}>
        <YearLine
          text={(found) => written(years.columns, yearKey, found)}
          points={years.rows
            .filter((row) => typeof row[yearKey] === "number")
            .map((row) => ({
              year: Number(row.key),
              value: Number(row[yearKey]),
              faint: Number(row.balls) < (years.chart.faint_below ?? 0),
            }))}
        />
      </Card>
    </Frame>,
    { ...SIZE, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
