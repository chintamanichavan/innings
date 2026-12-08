// Head-to-head: one batter against one bowler, every ball they have met, drawn from /v1.

import type { Metadata } from "next";
import Link from "next/link";

import { Chart, Tiles } from "@/components/infographics/Chart";
import { Actions } from "@/components/infographics/Parts";
import { ApiError } from "@/lib/api";
import { type PageProps, readPage } from "@/lib/page";
import { link } from "@/lib/sport";
import { type Versus, csvHref, v1 } from "@/lib/v1";

import { Pickers } from "./Pickers";

export const metadata: Metadata = { title: "Head-to-head" };

const FORMATS = ["", "T20", "ODI", "Test"];
// Some famous contests to start from.
const EXAMPLES: [string, string, string][] = [
  ["Steven Smith v James Anderson", "30a45b23", "d12143bf"],
  ["Virat Kohli v Josh Hazlewood", "ba607b88", "03806cf8"],
  ["Joe Root v Pat Cummins", "a343262c", "ded9240e"],
];

async function contest(batter: string, bowler: string, fmt: string) {
  try {
    return await v1<Versus>("head-to-head", { batter, bowler, fmt });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return error.message;
    throw error;
  }
}

export default async function HeadToHead(props: PageProps) {
  const { sport, q } = await readPage(props);
  const [batter, bowler, fmt] = [q.batter ?? "", q.bowler ?? "", q.fmt ?? ""];
  const duel = batter && bowler ? await contest(batter, bowler, fmt) : null;
  const here = (options: Record<string, string>) =>
    link(sport, "versus", "", { batter, bowler, fmt, ...options });
  const found = typeof duel === "object" ? duel : null;
  return (
    <>
      <p className="kicker">Head-to-head</p>
      <h1 className="page">
        {found ? `${found.batter.name} v ${found.bowler.name}` : "Batter against bowler"}
      </h1>
      {found && <p className="standfirst">{found.verdict}</p>}
      {typeof duel === "string" && <p className="standfirst">{duel}.</p>}
      <Pickers batter={found?.batter.name} bowler={found?.bowler.name} />
      {batter && bowler && (
        <div className="filters">
          <div className="seg">
            {FORMATS.map((one) => (
              <Link key={one} className={one === fmt ? "on" : ""} href={here({ fmt: one })}>
                {one || "All formats"}
              </Link>
            ))}
          </div>
        </div>
      )}
      {!duel && (
        <div className="pills">
          {EXAMPLES.map(([label, a, b]) => (
            <Link key={label} href={link(sport, "versus", "", { batter: a, bowler: b })}>
              {label}
            </Link>
          ))}
        </div>
      )}
      {found && (
        <>
          <Actions
            image={`${link(sport, "versus")}/image?batter=${batter}&bowler=${bowler}&fmt=${fmt}`}
            csv={csvHref("head-to-head", { batter, bowler, fmt })}
            api={`/v1/head-to-head?batter=${batter}&bowler=${bowler}&fmt=${fmt}`}
          />
          <Tiles
            keys={["balls", "runs", "sr", "dot"]}
            labels={{ balls: "Balls", runs: "Runs", sr: "Strike rate", dot: "Dot balls %" }}
            columns={found.columns}
            row={found.total}
          />
          <div className="infogrid">
            <Chart
              wide
              title="How the balls went"
              hint={found.outcomes.chart}
              columns={[]}
              rows={found.outcomes.rows}
              sides={[found.bowler.name, found.batter.name]}
            />
            {found.parts.map((part) => (
              <Chart
                key={part.title}
                title={part.title}
                hint={part.chart}
                columns={part.columns}
                rows={part.rows}
              />
            ))}
          </div>
          <p className="note">
            Wickets are the bowler&rsquo;s own: a run-out off their bowling is not counted against the
            batter here.
          </p>
        </>
      )}
    </>
  );
}
