// Share, which sits under a team's name.

"use client";

import { ShareButton } from "@/components/controls";

export function Actions({ title }: { title: string }) {
  return (
    <p className="row spaced">
      <ShareButton title={title} />
    </p>
  );
}
