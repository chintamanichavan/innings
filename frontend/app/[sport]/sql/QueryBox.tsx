// The query box: a plain form field, so a query lives in the address and can be shared.
// Ctrl+Enter (or Cmd+Enter) runs it.

"use client";

export function QueryBox({ query }: { query: string }) {
  return (
    <textarea
      name="q"
      className="sql-box"
      defaultValue={query}
      rows={Math.min(14, Math.max(6, query.split("\n").length + 1))}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      aria-label="SQL query"
      placeholder="select * from matches order by date desc limit 10"
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }
      }}
    />
  );
}
