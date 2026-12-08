// Data coverage: what every number on Ducky Data rests on, and what it does not reach.
// Drawn from /v1/coverage.

import type { Metadata } from "next";

import { Chart, Tiles } from "@/components/infographics/Chart";
import { Actions } from "@/components/infographics/Parts";
import { day, num, pct } from "@/lib/format";
import { type PageProps, readPage } from "@/lib/page";
import { type Coverage, apiHref, csvHref, v1 } from "@/lib/v1";

export const metadata: Metadata = { title: "Data coverage" };

const GENDER: Record<string, string> = { male: "Men", female: "Women" };

export default async function DataCoverage(props: PageProps) {
  await readPage(props);
  const held = await v1<Coverage>("coverage");
  const t = held.totals;
  const millions = (t.balls / 1e6).toFixed(1);
  const accuracy = held.styles.estimate_accuracy;
  return (
    <>
      <p className="kicker">Data coverage</p>
      <h1 className="page">What the data holds</h1>
      <p className="standfirst">
        {num(t.matches)} matches and {millions} million balls, from {day(t.first)} to {day(t.latest)}.
        Every number on Ducky Data rests on these records. Here is what they cover, and what they miss.
      </p>
      <Actions csv={csvHref("coverage")} api={apiHref("coverage")} />
      <Tiles
        keys={["matches", "balls", "competitions", "type"]}
        labels={{
          matches: "Matches",
          balls: "Balls",
          competitions: "Competitions",
          type: "Balls with the bowler's type",
        }}
        columns={[
          { key: "matches", label: "", digits: 0 },
          { key: "balls", label: "", digits: 0 },
          { key: "competitions", label: "", digits: 0 },
          { key: "type", label: "", digits: 0, unit: "%" },
        ]}
        row={{ ...t, type: Math.round(held.styles.type * 100) }}
      />

      <h2 className="label">What we do not have</h2>
      <section className="infocard">
        <ul className="limits">
          {held.limits.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <h2 className="label">International cricket, season by season</h2>
      <div className="infogrid">
        {held.charts.map((part) => (
          <Chart
            key={part.title}
            title={part.title}
            hint={part.chart}
            columns={part.columns}
            rows={part.rows}
          />
        ))}
      </div>
      <p className="note">{held.low_rule}</p>

      <h2 className="label">Each format</h2>
      <div className="scroll card">
        <table>
          <thead>
            <tr>
              <th className="l">Format</th>
              <th>Matches</th>
              <th className="l">First match</th>
              <th className="l">Latest</th>
              <th>Balls</th>
            </tr>
          </thead>
          <tbody>
            {held.formats.map((row) => (
              <tr key={row.fmt + row.gender}>
                <td className="l">
                  {row.fmt} · {GENDER[row.gender] ?? row.gender}
                </td>
                <td>{num(row.matches)}</td>
                <td className="l">{day(row.first)}</td>
                <td className="l">{day(row.latest)}</td>
                <td>{num(row.balls)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="label">Every competition</h2>
      <div className="scroll card">
        <table>
          <thead>
            <tr>
              <th className="l">Competition</th>
              <th>Matches</th>
              <th className="l">Seasons</th>
              <th className="l">Low seasons</th>
              <th className="l">Format</th>
            </tr>
          </thead>
          <tbody>
            {held.competitions.map((row) => (
              <tr key={row.league}>
                <td className="l">{row.league}</td>
                <td>{num(row.matches)}</td>
                <td className="l">
                  {row.first === row.latest ? row.first : `${row.first}–${row.latest}`} ({row.seasons})
                </td>
                <td className="l">{row.low.length ? row.low.join(", ") : "–"}</td>
                <td className="l">{row.fmt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="label">Who bowled what, and which hand</h2>
      <Tiles
        keys={["type", "family", "hand"]}
        labels={{
          type: "Bowler's exact type known",
          family: "Pace or spin known",
          hand: "Batter's hand known",
        }}
        columns={[
          { key: "type", label: "", digits: 0, unit: "%" },
          { key: "family", label: "", digits: 0, unit: "%" },
          { key: "hand", label: "", digits: 0, unit: "%" },
        ]}
        row={{
          type: Math.round(held.styles.type * 100),
          family: Math.round(held.styles.family * 100),
          hand: Math.round(held.styles.hand * 100),
        }}
      />
      <p className="note">
        Shares of all balls. Styles come from Wikipedia player pages. Where a page gives none, pace or
        spin is estimated from scorecards, and only when the estimate is at least 90% sure
        {accuracy != null &&
          `; on bowlers whose style is known, those estimates were right ${pct(accuracy)} of the time`}
        .
      </p>
    </>
  );
}
