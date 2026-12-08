// The opening moment: Ducky waddles in along the baseline, each letter of "Ducky Data" pops up
// as Ducky passes it, and Ducky stops at the end, standing in for the full stop. Then the
// curtain lifts off the page.
//
// Ducky is a 3D model made by Blender (animation/duck.py), rendered as one row of walk-cycle
// frames; this file and the "intro" rules in globals.css only place and move it. There is no
// script, so it plays from the very first paint. It lives in the root layout, which is drawn
// once per page load: moving between pages does not replay it, and a reader who asks for less
// motion never sees it.

const NAME = "Ducky Data";
const WALK_MS = 1300; // Ducky's walk from the first letter to the end (as .intro-walk in CSS)
const LETTER_GAP_MS = WALK_MS / NAME.length; // each letter pops up as Ducky reaches it

export function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <p className="intro-name">
        {[...NAME].map((letter, index) => (
          <span key={index} style={{ animationDelay: `${index * LETTER_GAP_MS}ms` }}>
            {letter === " " ? "\u00a0" : letter}
          </span>
        ))}
        <span className="intro-walk">
          <i className="intro-duck" />
        </span>
      </p>
    </div>
  );
}
