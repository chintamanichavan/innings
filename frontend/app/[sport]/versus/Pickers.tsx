// The batter and the bowler to set against each other. A choice goes into the address.

"use client";

import { SearchBox } from "@/components/SearchBox";
import { useSetQuery } from "@/components/controls";
import type { Found } from "@/lib/types";

export function Pickers({ batter, bowler }: { batter?: string; bowler?: string }) {
  const setQuery = useSetQuery();
  const choose = (slot: "batter" | "bowler") => (found: Found) => {
    if (found.kind === "player") setQuery({ [slot]: found.player_id });
  };
  return (
    <div className="filters pickers">
      <SearchBox inline playersOnly placeholder="Batter" shown={batter} onPick={choose("batter")} />
      <span className="sub">against</span>
      <SearchBox inline playersOnly placeholder="Bowler" shown={bowler} onPick={choose("bowler")} />
    </div>
  );
}
