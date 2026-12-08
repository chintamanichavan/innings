// Small pieces every infographic page shares: the form strip and the actions bar.

import { day } from "@/lib/format";
import type { FormRow } from "@/lib/v1";

/** The latest matches as broadcast form chips: the score (* not out) or the figures, newest first. */
export function FormStrip({ rows, role }: { rows: FormRow[]; role: "bat" | "bowl" }) {
  const shown = rows.filter((row) => (role === "bat" ? row.runs != null : row.wickets != null));
  if (!shown.length) return null;
  return (
    <>
      <h3 className="label">Latest matches in this format</h3>
      <div className="formstrip">
        {shown.map((row) => (
          <span key={row.date + (row.opponent ?? "")} title={`${row.league}, ${day(row.date)}`}>
            <b>
              {role === "bat" ? `${row.runs}${row.out ? "" : "*"}` : `${row.wickets}/${row.conceded}`}
            </b>
            v {row.opponent ?? "?"}
          </span>
        ))}
      </div>
    </>
  );
}

/** Save the infographic as a picture, take its numbers as CSV, or read its API answer. */
export function Actions({ image, csv, api }: { image?: string; csv?: string; api: string }) {
  return (
    <div className="actions">
      {image && (
        <a className="btn sm" href={image} download>
          Save image
        </a>
      )}
      {csv && (
        <a className="btn sm alt" href={csv} download>
          Download CSV
        </a>
      )}
      <a className="btn sm alt" href={api} target="_blank" rel="noreferrer">
        API answer
      </a>
    </div>
  );
}
