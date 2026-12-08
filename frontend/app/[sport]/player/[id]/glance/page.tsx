// A player at a glance: one format at a time, every part drawn as the API's hint says.
// The image of this card is at ./image (see image/route.tsx).

import type { Metadata } from "next";
import Link from "next/link";

import { Chart, Tiles } from "@/components/infographics/Chart";
import { Actions, FormStrip } from "@/components/infographics/Parts";
import { type PageProps, readPage } from "@/lib/page";
import { link } from "@/lib/sport";
import { type Glance, v1 } from "@/lib/v1";

type Props = PageProps<{ id: string }>;

const HAND: Record<string, string> = { L: "Left-handed batter", R: "Right-handed batter" };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { args, q } = await readPage(props);
  const card = await v1<Glance>(`players/${args.id}/glance`, { fmt: q.fmt });
  return { title: `${card.player.name} at a glance` };
}

export default async function PlayerGlance(props: Props) {
  const { sport, args, q } = await readPage(props);
  const card = await v1<Glance>(`players/${args.id}/glance`, { fmt: q.fmt });
  const style = [card.player.hand && HAND[card.player.hand], card.player.bowl_type?.replace(/-/g, " ")]
    .filter(Boolean)
    .join(" · ");
  const roles = (["bat", "bowl"] as const).filter((role) => card.roles[role]);
  const here = link(sport, "player", args.id);
  return (
    <>
      <p className="kicker">
        At a glance <span className="sep">{card.fmt}</span>
      </p>
      <h1 className="page">
        <Link href={here}>{card.player.name}</Link>
      </h1>
      {style && <p className="standfirst">{style}</p>}
      <div className="filters">
        <div className="seg">
          {card.formats.map((one) => (
            <Link
              key={one.fmt}
              className={one.fmt === card.fmt ? "on" : ""}
              href={`${here}/glance?fmt=${one.fmt}`}
            >
              {one.fmt}
            </Link>
          ))}
        </div>
      </div>
      <Actions
        image={`${here}/glance/image?fmt=${card.fmt}`}
        api={`/v1/players/${args.id}/glance?fmt=${card.fmt}`}
      />
      {roles.map((role) => {
        const part = card.roles[role]!;
        return (
          <section key={role}>
            <h2 className="label">{part.title}</h2>
            <Tiles
              keys={part.chart.keys ?? []}
              labels={part.chart.labels}
              columns={part.columns}
              row={part.total}
            />
            <div className="infogrid">
              {part.parts.map((one) => (
                <Chart
                  key={one.title}
                  title={one.title}
                  hint={one.chart}
                  columns={one.columns}
                  rows={one.rows}
                />
              ))}
              <Chart title={part.out.title} hint={part.out.chart} columns={[]} rows={part.out.rows} />
            </div>
            <FormStrip rows={card.form.rows} role={role} />
          </section>
        );
      })}
      <p className="note">
        From every ball Cricsheet records in {card.fmt}. Phases and bowling types follow the definitions
        on How it works.
      </p>
    </>
  );
}
