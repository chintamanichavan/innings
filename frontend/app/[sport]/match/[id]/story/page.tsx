// A match as an infographic: the swing of the win chance with the turning balls numbered,
// the worm and the Manhattan. Drawn from /v1/matches/{id}/story.

import type { Metadata } from "next";
import Link from "next/link";

import { Manhattan, Swing, Turning, Worm } from "@/components/infographics/MatchCharts";
import { Actions } from "@/components/infographics/Parts";
import { day } from "@/lib/format";
import { type PageProps, readPage } from "@/lib/page";
import { link } from "@/lib/sport";
import { type Story, v1 } from "@/lib/v1";

type Props = PageProps<{ id: string }>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { args } = await readPage(props);
  const story = await v1<Story>(`matches/${args.id}/story`);
  return { title: `${story.match.team1} v ${story.match.team2}: the story` };
}

export default async function MatchStory(props: Props) {
  const { sport, args } = await readPage(props);
  const story = await v1<Story>(`matches/${args.id}/story`);
  const m = story.match;
  const here = link(sport, "match", args.id);
  return (
    <>
      <p className="kicker">
        The story <span className="sep">{m.league}</span>
        <span className="sep">{day(m.date)}</span>
      </p>
      <h1 className="page">{story.headline}</h1>
      <p className="standfirst">{story.standfirst}</p>
      <p className="note">
        {m.team1} {m.line1} · {m.team2} {m.line2} · {m.result} · {m.venue} ·{" "}
        <Link href={here}>Scorecard and commentary</Link>
      </p>
      <Actions image={`${here}/story/image`} api={`/v1/matches/${args.id}/story`} />
      <div className="infogrid">
        <section className="infocard wide">
          <header>
            <h3>How the win chance swung</h3>
            <span className="sub">{m.team1}&rsquo;s chance of winning, ball by ball</span>
          </header>
          <Swing story={story} />
          <Turning story={story} />
        </section>
        <section className="infocard">
          <header>
            <h3>The worm</h3>
            <span className="sub">Runs as the overs passed; dots are overs with a wicket</span>
          </header>
          <Worm story={story} />
        </section>
        <section className="infocard">
          <header>
            <h3>The Manhattan</h3>
            <span className="sub">Runs in each over; a dot marks a wicket</span>
          </header>
          <Manhattan story={story} />
        </section>
      </div>
    </>
  );
}
