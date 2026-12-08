// Share and compare, which sit under a player's name.

"use client";

import Link from "next/link";

import { ShareButton } from "@/components/controls";
import { type Sport, link } from "@/lib/sport";

export function Actions({ sport, id, name }: { sport: Sport; id: string; name: string }) {
  return (
    <p className="row spaced">
      <ShareButton title={name} />
      <Link className="btn alt sm" href={link(sport, "compare", "", { a: id })}>
        Compare
      </Link>
    </p>
  );
}
