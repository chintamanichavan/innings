// What /api/greatest returns: one tab of judged ratings with the measured numbers beside them.

export interface Factor {
  key: string;
  label: string;
  weight: number; // the default; the reader can change it
}

export interface MeasuredColumn {
  key: string;
  label: string;
  digits: number;
}

export interface GreatRow {
  name: string;
  team: string;
  figures: string;
  ratings: Record<string, number>; // 0 to 10 for each factor
  score: number; // at the default weights
  player_id: string | null;
  match_id: string | null;
  career: number | null; // career runs or wickets, for the share the data covers
  measured: Record<string, number | null> | null; // null when the data does not reach it
}

export interface Board {
  tab: string;
  title: string;
  tabs: { key: string; title: string }[];
  factors: Factor[];
  measured: MeasuredColumn[];
  of: number; // how many careers or innings the measured rank is out of
  ranked_by: string;
  floor: number | null; // balls a career needs to be ranked
  rows: GreatRow[];
}
