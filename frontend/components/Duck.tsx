// The badge beside a nought on a scorecard: Ducky (components/Ducky.tsx), standing still.

import { Ducky } from "./Ducky";

export function Duck() {
  return (
    <span className="duck" title="Out for a duck">
      <Ducky label="Out for a duck" />
    </span>
  );
}
