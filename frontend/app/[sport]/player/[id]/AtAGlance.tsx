// The player page's "At a glance" section: the main role's phase and style charts from the
// player card, with a link to the full card and its picture.

import Link from "next/link";

import { Chart } from "@/components/infographics/Chart";
import { type Sport, link } from "@/lib/sport";
import type { Glance } from "@/lib/v1";

export function AtAGlance({
  sport,
  id,
  card,
  role,
}: {
  sport: Sport;
  id: string;
  card: Glance;
  role: "bat" | "bowl";
}) {
  const part = card.roles[role] ?? card.roles.bat ?? card.roles.bowl;
  if (!part) return null;
  const full = `${link(sport, "player", id)}/glance?fmt=${card.fmt}`;
  return (
    <section>
      <h2 className="label">At a glance · {part.title}</h2>
      <div className="infogrid">
        {part.parts.slice(0, 2).map((one) => (
          <Chart
            key={one.title}
            title={one.title}
            hint={one.chart}
            columns={one.columns}
            rows={one.rows}
          />
        ))}
      </div>
      <div className="actions">
        <Link className="btn sm" href={full}>
          The full card
        </Link>
        <a
          className="btn sm alt"
          href={`${link(sport, "player", id)}/glance/image?fmt=${card.fmt}`}
          download
        >
          Save image
        </a>
      </div>
    </section>
  );
}
