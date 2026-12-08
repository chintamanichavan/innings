// The greatest in Test cricket: judged ratings the reader can re-weight, with the measured
// numbers beside every row the ball-by-ball data reaches (Tests since December 2001).

import type { Metadata } from "next";
import Link from "next/link";

import { api } from "@/lib/api";
import { num } from "@/lib/format";
import { type PageProps, readPage } from "@/lib/page";
import { link } from "@/lib/sport";

import type { Board } from "./types";
import { Weighted } from "./Weighted";

export const metadata: Metadata = { title: "The greatest" };

const TABS = ["batters", "bowlers", "innings", "spells"];

function Notes({ board }: { board: Board }) {
  const career = board.floor != null;
  const counted = board.tab === "batters" ? "runs" : "wickets";
  const above = board.tab === "batters" ? "runs above expected" : "wickets above expected";
  return (
    <>
      <p className="note">
        The ratings are our judgement, not measured data. Treat gaps of under about 3 points as level.
        Ratings and key figures marked &ldquo;from memory&rdquo; have not been checked against records.
      </p>
      {career ? (
        <p className="note">
          Career covered is the share of the career&rsquo;s {counted} the data holds: our Tests start in
          December 2001 and miss some early series. Rank is by {above}, among the {num(board.of)} Test{" "}
          {board.tab} with at least {num(board.floor)} balls in the data, shown only when the data holds
          at least half the career. Wins added sums the win chance added on every ball.
        </p>
      ) : (
        <p className="note">
          Win chance moved is how much the {board.tab === "innings" ? "batting" : "bowling"}{" "}
          side&rsquo;s chance of winning rose, ball by ball, during this{" "}
          {board.tab === "innings" ? "innings" : "spell"}. It can pass 100 points when the chance fell
          and was won back. Rank is among the {num(board.of)} Test {board.tab} in the data. The 2006
          Oval Test, awarded after a forfeit, is left out.
        </p>
      )}
    </>
  );
}

export default async function Greatest(props: PageProps) {
  const { sport, q } = await readPage(props);
  const tab = TABS.includes(q.tab) ? q.tab : "batters";
  const board = await api<Board>("greatest", { tab });
  const reached = board.rows.filter((row) => row.measured).length;
  return (
    <>
      <p className="kicker">
        The greatest <span className="sep">Test cricket</span>
      </p>
      <h1 className="page">The greatest in Test cricket</h1>
      <p className="standfirst">
        Our ratings, which you can re-weight. The ball-by-ball data reaches {reached} of these{" "}
        {board.rows.length} {board.tab}; for those, what the balls measured sits beside what we judged.
      </p>
      <div className="filters">
        <div className="seg">
          {board.tabs.map((item) => (
            <Link
              key={item.key}
              className={item.key === tab ? "on" : ""}
              href={link(sport, "greatest", "", { tab: item.key })}
            >
              {item.title}
            </Link>
          ))}
        </div>
      </div>
      <h2 className="label">How much each thing counts</h2>
      <Weighted key={tab} sport={sport} board={board} />
      <Notes board={board} />
    </>
  );
}
