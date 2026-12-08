// The SQL console: one read-only SELECT over every table, answered as a table (and a chart when
// the result's shape suits one). The query is in the address, so a result is a link to share.
// The rules that keep it read-only live on the server (src/innings/web/v1/sql.py).

import type { Metadata } from "next";
import Link from "next/link";

import { Chart } from "@/components/infographics/Chart";
import { Actions } from "@/components/infographics/Parts";
import { ApiError } from "@/lib/api";
import { num } from "@/lib/format";
import { type PageProps, readPage } from "@/lib/page";
import { link } from "@/lib/sport";
import { type Column, type Row, type SqlAnswer, type SqlSchema, apiHref, csvHref, v1 } from "@/lib/v1";

import { QueryBox } from "./QueryBox";

export const metadata: Metadata = { title: "SQL" };

const DECIMALS = /^(DOUBLE|FLOAT|DECIMAL|REAL)/i;
const NUMBERS =
  /^(TINYINT|SMALLINT|INTEGER|BIGINT|HUGEINT|U?(TINY|SMALL|BIG)?INT|DOUBLE|FLOAT|DECIMAL|REAL)/i;

async function answer(query: string): Promise<SqlAnswer | string> {
  try {
    return await v1<SqlAnswer>("sql", { q: query });
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return error.message;
    throw error;
  }
}

function cell(value: SqlAnswer["rows"][number][number], numeric: boolean, decimals: boolean) {
  if (value == null) return <span className="dim">null</span>;
  if (numeric && typeof value === "number")
    return num(value, decimals && !Number.isInteger(value) ? 2 : 0);
  return String(value);
}

function Result({ found, query }: { found: SqlAnswer; query: string }) {
  const kinds = found.columns.map((column) => ({
    numeric: NUMBERS.test(column.type),
    decimals: DECIMALS.test(column.type),
  }));
  const columns: Column[] = found.columns.map((column, index) => ({
    key: column.name,
    label: column.name,
    digits: kinds[index].decimals ? 2 : 0,
  }));
  const rows: Row[] = found.rows.map((row) =>
    Object.fromEntries(row.map((value, index) => [found.columns[index].name, value])),
  );
  return (
    <>
      <p className="note">
        {num(found.rows.length)} row{found.rows.length === 1 ? "" : "s"} in {num(found.ms, 0)} ms
        {found.truncated && " — showing the first 5,000; the CSV holds up to 100,000"}
      </p>
      <Actions csv={csvHref("sql", { q: query })} api={apiHref("sql", { q: query })} />
      {found.chart && (
        <div className="infogrid">
          <Chart wide title="Your result" hint={found.chart} columns={columns} rows={rows} />
        </div>
      )}
      <div className="scroll card sql-result">
        <table>
          <thead>
            <tr>
              {found.columns.map((column, index) => (
                <th key={index} className={kinds[index].numeric ? "" : "l"} title={column.type}>
                  {column.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {found.rows.map((row, at) => (
              <tr key={at}>
                {row.map((value, index) => (
                  <td key={index} className={kinds[index].numeric ? "" : "l"}>
                    {cell(value, kinds[index].numeric, kinds[index].decimals)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Tables({ schema }: { schema: SqlSchema }) {
  return (
    <aside className="sql-tables">
      <h2 className="label">Tables</h2>
      {schema.tables.map((table, index) => (
        <details key={table.name} open={index === 0}>
          <summary>
            <code>{table.name}</code> <span className="dim">{num(table.rows)} rows</span>
          </summary>
          {table.about && <p className="note">{table.about}</p>}
          <ul>
            {table.columns.map((column) => (
              <li key={column.name}>
                <code>{column.name}</code> <span className="dim">{column.type.toLowerCase()}</span>
                {column.note && <span className="sub"> — {column.note}</span>}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </aside>
  );
}

export default async function Sql(props: PageProps) {
  const { sport, q } = await readPage(props);
  const query = q.q ?? "";
  const [schema, found] = await Promise.all([
    v1<SqlSchema>("sql/tables"),
    query ? answer(query) : Promise.resolve(null),
  ]);
  return (
    <>
      <p className="kicker">SQL</p>
      <h1 className="page">Ask the data in SQL</h1>
      <p className="standfirst">
        Every ball, match and player Ducky Data holds, read-only. One SELECT at a time, up to 10 seconds
        and 5,000 rows; the CSV holds up to 100,000.
      </p>
      <div className="sql-page">
        <div className="sql-main">
          <form className="sql-form" action={link(sport, "sql")} method="get">
            <QueryBox query={query} />
            <div className="actions">
              <button className="btn" type="submit">
                Run
              </button>
              <span className="note">Ctrl+Enter runs it too.</span>
            </div>
          </form>
          <div className="pills">
            {schema.examples.map((example) => (
              <Link key={example.title} href={link(sport, "sql", "", { q: example.query })}>
                {example.title}
              </Link>
            ))}
          </div>
          {typeof found === "string" && <p className="sql-error">{found}</p>}
          {found && typeof found !== "string" && <Result found={found} query={query} />}
        </div>
        <Tables schema={schema} />
      </div>
    </>
  );
}
