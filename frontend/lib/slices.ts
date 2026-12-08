// A slice of every ball, as /api/slice and /api/ask send it, and the words for its parts.

import type { Column } from "./format";
import type { Query } from "./sport";

/** The filters a slice can carry. The page's address uses the same names. */
export const SLICE_FIELDS = [
  "role",
  "batter",
  "bowler",
  "hand",
  "type",
  "family",
  "fmt",
  "league",
  "phase",
  "chase",
  "venue",
  "team",
  "opponent",
  "first",
  "last",
  "inn",
  "position",
  "result",
  "toss",
  "home",
  "by",
  "min",
] as const;

export type SliceField = (typeof SLICE_FIELDS)[number];
export type SliceQuery = Partial<Record<SliceField, string>>;

export type SliceRow = Record<string, number | null> & { key: string; label: string };

export interface SliceAnswer {
  slice: SliceQuery;
  title: string;
  columns: Column[];
  total: Record<string, number | null>;
  rows: SliceRow[];
  min: number;
  names: { batter: string | null; bowler: string | null };
  coverage: Coverage;
  estimated: number | null; // share of this slice's pace-or-spin balls that rest on estimates
}

export interface Coverage {
  type: number; // share of balls whose bowler's type is known
  hand: number; // share of balls whose batter's hand is known
  family: number; // share whose bowler is known or estimated to be pace or spin
  estimate_accuracy: number | null; // how often a sure estimate was right, on known bowlers
}

/** The slice fields out of a page's query, and nothing else. */
export function sliceOf(query: Record<string, string>): SliceQuery {
  const picked: SliceQuery = {};
  for (const name of SLICE_FIELDS) if (query[name]) picked[name] = query[name];
  return picked;
}

/** Whose numbers a matchup shows: the bowler's only when a bowler is named and no batter. */
export function roleOf(slice: SliceQuery): "bat" | "bowl" {
  if (slice.role === "bat" || slice.role === "bowl") return slice.role;
  return slice.bowler && !slice.batter ? "bowl" : "bat";
}

export const BOWLING_TYPES: [key: string, label: string][] = [
  ["right-pace", "Right-arm pace"],
  ["left-pace", "Left-arm pace"],
  ["off-spin", "Off-spin"],
  ["leg-spin", "Leg-spin"],
  ["left-orthodox", "Left-arm orthodox"],
  ["left-wrist", "Left-arm wrist-spin"],
];

export const PHASES: [key: string, label: string][] = [
  ["powerplay", "Powerplay"],
  ["middle", "Middle overs"],
  ["death", "Death overs"],
  ["new-ball", "Test: new ball"],
  ["old-ball", "Test: old ball"],
  ["second-new-ball", "Test: second new ball"],
];

// The standard filters, each seen from the side of the player whose numbers these are.
export const RESULTS: [key: string, label: string][] = [
  ["won", "Won"],
  ["lost", "Lost"],
  ["other", "Drawn, tied or no result"],
];
export const TOSSES: [key: string, label: string][] = [
  ["won", "Won the toss"],
  ["lost", "Lost the toss"],
];
export const GROUNDS: [key: string, label: string][] = [
  ["home", "At home"],
  ["away", "Away"],
  ["neutral", "Neutral ground"],
];
export const INNINGS_NUMBERS: [key: string, label: string][] = [
  ["1", "1st innings"],
  ["2", "2nd innings"],
  ["3", "3rd innings"],
  ["4", "4th innings"],
];
export const POSITIONS: [key: string, label: string][] = Array.from({ length: 11 }, (_, index) => [
  String(index + 1),
  `Batting at ${index + 1}`,
]);

/** The ways a table can be split, for whoever's numbers it shows. */
export function splitsFor(role: "bat" | "bowl"): [key: string, label: string][] {
  const opponentKind: [string, string][] =
    role === "bat"
      ? [
          ["type", "Bowling type"],
          ["family", "Pace or spin"],
          ["bowler", "Each bowler"],
        ]
      : [
          ["hand", "Batting hand"],
          ["batter", "Each batter"],
        ];
  return [
    ["year", "Year"],
    ...opponentKind,
    ["phase", "Phase"],
    ["venue", "Ground"],
    ["opponent", "Opponent"],
    ["league", "League"],
    ["fmt", "Format"],
    ["home", "Home or away"],
    ["result", "Result"],
    ["toss", "Toss"],
    ["inn", "Innings of the match"],
    ["position", "Batting position"],
    ["innings", "Each innings"],
  ];
}

/** Which partly known style, if any, a split or filter leans on. */
export type StyleNeed = "type" | "family" | "hand" | null;

export function needsStyles(slice: SliceQuery): StyleNeed {
  if (slice.by === "type" || slice.type) return "type";
  if (slice.by === "family" || slice.family) return "family";
  if (slice.by === "hand" || slice.hand) return "hand";
  return null;
}

/** The query for /api/slice, with a sort if one was chosen. */
export function sliceParams(slice: SliceQuery, sort = ""): Query {
  return { ...slice, sort };
}
