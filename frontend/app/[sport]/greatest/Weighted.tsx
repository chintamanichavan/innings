// The judged table with the reader's own weights. Sliders change how much each factor counts;
// the scores and ranks follow at once. Python has already worked out every number shown,
// so this only multiplies ratings by weights.

"use client";

import Link from "next/link";
import { useState } from "react";

import { num, pct, signed } from "@/lib/format";
import { type Sport, link } from "@/lib/sport";

import type { Board, GreatRow, MeasuredColumn } from "./types";

const MAX_WEIGHT = 50;
const ONE: Record<string, string> = {
  batters: "Batter",
  bowlers: "Bowler",
  innings: "Innings",
  spells: "Spell",
};

function scoreOf(row: GreatRow, weights: Record<string, number>): number {
  const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  if (!total) return 0;
  const sum = Object.entries(weights).reduce(
    (acc, [key, weight]) => acc + row.ratings[key] * weight,
    0,
  );
  return (sum / total) * 10;
}

function measuredCell(board: Board, column: MeasuredColumn, value: number | null | undefined) {
  if (value == null) return "–";
  const career = board.floor != null;
  if (column.key === "rank") return `${num(value)} of ${num(board.of)}`;
  if (column.key === "cover") return pct(Math.min(value, 1));
  if (column.key === "wpa") return career ? num(value, 1) : `${signed(value * 100)} pts`;
  if (column.key === "rae" || column.key === "waa") return signed(value, column.digits);
  return num(value, column.digits);
}

function RowName({ sport, row }: { sport: Sport; row: GreatRow }) {
  const href = row.match_id
    ? link(sport, "match", row.match_id)
    : row.player_id
      ? link(sport, "player", row.player_id)
      : null;
  return (
    <>
      {href ? (
        <Link href={href}>
          <b>{row.name}</b>
        </Link>
      ) : (
        <b>{row.name}</b>
      )}
      <span className="sub">
        {row.team} · {row.figures}
      </span>
    </>
  );
}

export function Weighted({ sport, board }: { sport: Sport; board: Board }) {
  const defaults = Object.fromEntries(board.factors.map((factor) => [factor.key, factor.weight]));
  const [weights, setWeights] = useState<Record<string, number>>(defaults);
  const changed = board.factors.some((factor) => weights[factor.key] !== factor.weight);
  const scored = board.rows
    .map((row) => ({ row, score: scoreOf(row, weights) }))
    .sort((a, b) => b.score - a.score);
  // Equal scores share a rank, as in the sheet.
  const rankOf = (score: number) => 1 + scored.filter((other) => other.score > score + 1e-9).length;
  return (
    <>
      <div className="weights">
        {board.factors.map((factor) => (
          <label key={factor.key}>
            <span>{factor.label}</span>
            <input
              type="range"
              min={0}
              max={MAX_WEIGHT}
              step={5}
              value={weights[factor.key]}
              onChange={(event) => setWeights({ ...weights, [factor.key]: Number(event.target.value) })}
            />
            <b>{weights[factor.key]}</b>
          </label>
        ))}
        {changed && (
          <button className="btn sm alt" onClick={() => setWeights(defaults)}>
            Back to our weights
          </button>
        )}
      </div>
      <div className="scroll great">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th className="l">{ONE[board.tab]}</th>
              <th>Score</th>
              {board.measured.map((column) => (
                <th key={column.key} className="measured">
                  {column.label}
                </th>
              ))}
              {board.factors.map((factor) => (
                <th key={factor.key}>{factor.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scored.map(({ row, score }) => (
              <tr key={row.name}>
                <td>{rankOf(score)}</td>
                <td className="l wrap">
                  <RowName sport={sport} row={row} />
                </td>
                <td className="win">{num(score, 1)}</td>
                {row.measured ? (
                  board.measured.map((column) => (
                    <td key={column.key} className="measured">
                      {measuredCell(board, column, row.measured?.[column.key])}
                    </td>
                  ))
                ) : (
                  <td className="measured l dim" colSpan={board.measured.length}>
                    No ball-by-ball data
                  </td>
                )}
                {board.factors.map((factor) => (
                  <td key={factor.key}>{num(row.ratings[factor.key], 1)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
