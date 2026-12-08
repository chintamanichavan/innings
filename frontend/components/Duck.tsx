// The duck that walks off when a batter is out for nought: Ducky (components/Ducky.tsx), whose
// walk CSS plays while it slides away. It starts
// when it scrolls into view, so a duck far down a scorecard is not missed. With less motion
// asked for, the duck stays standing beside the nought.

"use client";

import { useEffect, useRef, useState } from "react";

import { Ducky } from "./Ducky";

export function Duck() {
  const spot = useRef<HTMLSpanElement>(null);
  const [going, setGoing] = useState(false);
  useEffect(() => {
    const element = spot.current;
    if (!element) return;
    const watcher = new IntersectionObserver(
      ([seen]) => {
        if (seen.isIntersecting) {
          setGoing(true);
          watcher.disconnect();
        }
      },
      { threshold: 1 },
    );
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  return (
    <span
      ref={spot}
      className={going ? "duck go" : "duck"}
      role="img"
      aria-label="Out for a duck"
      title="Out for a duck"
    >
      <Ducky walking={going} />
    </span>
  );
}
