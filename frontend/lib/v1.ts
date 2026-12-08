// The /v1 stats API: its answers' shapes, and one call to fetch them. The infographics draw
// only from here, so anything they show, anyone on the tailnet can fetch too.

import { ApiError } from "./api";
import { num, pct } from "./format";
import { type Query, queryString } from "./sport";

const SERVER_BASE = process.env.API_URL ?? "http://127.0.0.1:8000";

/** GET /v1/<path> and return its `data`. Throws an ApiError with a readable message. */
export async function v1<T>(path: string, params: Query = {}): Promise<T> {
  const base = typeof window === "undefined" ? SERVER_BASE : "";
  const response = await fetch(`${base}/v1/${path}${queryString(params)}`, { cache: "no-store" });
  if (response.ok) return ((await response.json()) as { data: T }).data;
  const problem = (await response.json().catch(() => ({}))) as { detail?: unknown };
  const detail = typeof problem.detail === "string" ? problem.detail : "The server did not answer.";
  throw new ApiError(detail, response.status);
}

/** The address of a /v1 answer, as a link a reader can open. */
export const apiHref = (path: string, params: Query = {}) => `/v1/${path}${queryString(params)}`;

/** The address of a /v1 answer as CSV, for a download link. */
export const csvHref = (path: string, params: Query = {}) =>
  `/v1/${path}${queryString({ ...params, format: "csv" })}`;

/** Which chart draws a table; chosen by the server (see web/v1/charts.py). */
export interface Hint {
  kind:
    "tiles" | "bars" | "rank" | "line" | "mirror" | "strip" | "share" | "worm" | "manhattan" | "swing";
  x: string;
  y?: string;
  y_label?: string;
  size?: string; // the column saying how much a part rests on
  faint_below?: number; // parts resting on less are drawn faintly
  faint_note?: string; // what a faint part means, when it is not too few balls
  limit?: number;
  keys?: string[]; // tiles: which numbers, in order
  labels?: Record<string, string>; // tiles: their plain names
  side?: string; // mirror: the column naming each part's side
  mark?: string; // manhattan: the column marking wickets
  team?: string; // swing: whose win chance is drawn
}

export interface Column {
  key: string;
  label: string;
  digits: number;
  unit?: string; // written after the number, such as "%"
}

export type Row = Record<string, string | number | boolean | null>;

export interface Part {
  title: string;
  chart: Hint;
  columns: Column[];
  rows: Row[];
}

export interface RoleCard {
  title: string;
  total: Row;
  columns: Column[];
  chart: Hint;
  parts: Part[];
  out: { title: string; chart: Hint; rows: Row[] };
}

export interface FormRow {
  date: string;
  league: string;
  opponent: string | null;
  runs: number | null;
  balls: number;
  out: boolean;
  wickets: number | null;
  conceded: number;
}

export interface Glance {
  player: { player_id: string; name: string; hand: string | null; bowl_type: string | null };
  fmt: string;
  formats: { fmt: string; bat_balls: number; bowl_balls: number }[];
  roles: Partial<Record<"bat" | "bowl", RoleCard>>;
  form: { chart: Hint; rows: FormRow[] };
}

export interface Versus {
  batter: { player_id: string; name: string };
  bowler: { player_id: string; name: string };
  fmt: string | null;
  total: Row;
  columns: Column[];
  verdict: string;
  outcomes: { chart: Hint; rows: Row[] };
  parts: Part[];
}

export interface Over {
  over: number;
  runs: number;
  wickets: number;
  score: number;
}

export interface StoryInnings {
  number: number;
  team: string;
  runs: number;
  wickets: number;
  overs: string;
  target: number | null;
  by_over: Over[];
  partnerships: {
    wicket: number;
    runs: number;
    balls: number;
    batters: { name: string; runs: number }[];
  }[];
  fall_of_wickets: { wicket: number; score: number; name: string; over: string }[];
}

export interface Story {
  match: {
    match_id: string;
    date: string;
    league: string;
    fmt: string;
    venue: string;
    team1: string;
    team2: string;
    line1: string;
    line2: string;
    result: string;
  };
  headline: string;
  standfirst: string;
  innings: StoryInnings[];
  swing: { chart: Hint; rows: { seq: number; innings: number; at: string; wp1: number }[] };
  turning: {
    rows: {
      seq: number;
      innings: number;
      at: string;
      score: string;
      text: string;
      bat_team: string;
      swing: number;
      team: string;
    }[];
  };
}

export interface SliceV1 {
  slice: Record<string, string | number>;
  title: string;
  columns: Column[];
  total: Row;
  rows: Row[];
  chart: Hint;
  question?: string;
}

/** How a number in a column is written: its own digits, a share as a percent. */
export function written(columns: Column[], key: string, found: number | null): string {
  if (key === "share") return pct(found);
  const column = columns.find((one) => one.key === key);
  const text = num(found, column?.digits ?? 0);
  return found != null && column?.unit ? text + column.unit : text;
}

export interface Coverage {
  totals: { matches: number; balls: number; competitions: number; first: string; latest: string };
  formats: {
    fmt: string;
    gender: string;
    first: string;
    latest: string;
    matches: number;
    balls: number;
  }[];
  competitions: {
    league: string;
    fmt: string;
    first: number;
    latest: number;
    seasons: number;
    matches: number;
    low: number[];
  }[];
  charts: Part[];
  styles: { type: number; hand: number; family: number; estimate_accuracy: number | null };
  limits: string[];
  low_rule: string;
}

export interface SqlAnswer {
  columns: { name: string; type: string }[];
  rows: (string | number | boolean | null)[][];
  truncated: boolean;
  ms: number;
  chart: Hint | null;
}

export interface SqlSchema {
  tables: {
    name: string;
    rows: number;
    about: string | null;
    columns: { name: string; type: string; note: string | null }[];
  }[];
  examples: { title: string; query: string }[];
}
