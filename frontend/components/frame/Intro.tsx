// The opening moment: the Ducky Data mark hatches (an egg-shaped nought wobbles, cracks along a
// rising line and a duckling pops out), then the name slides in beside it, and the curtain
// lifts off the page. CSS only (the ".hatch" and ".intro" rules in globals.css), so it plays
// from the very first paint. It lives in the root layout, drawn once per page load: moving
// between pages does not replay it, and a reader who asks for less motion never sees it.

import { Hatch } from "@/components/Hatch";

const NAME = "Ducky Data";
const NAME_FROM_MS = 1000; // the name starts as the duckling appears
const LETTER_GAP_MS = 40;

export function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <div className="intro-mark">
        <Hatch id="intro" play />
      </div>
      <p className="intro-name">
        {[...NAME].map((letter, index) => (
          <span key={index} style={{ animationDelay: `${NAME_FROM_MS + index * LETTER_GAP_MS}ms` }}>
            {letter === " " ? " " : letter}
          </span>
        ))}
      </p>
    </div>
  );
}
