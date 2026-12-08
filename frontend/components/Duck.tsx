// The badge beside a nought on a scorecard: the Ducky Data mark, a duckling hatched from the
// egg-shaped nought that gave the duck its name.

import { Hatch } from "./Hatch";

export function Duck({ id }: { id: string }) {
  return (
    <span className="duck" title="Out for a duck">
      <Hatch id={`duck-${id}`} label="Out for a duck" />
    </span>
  );
}
