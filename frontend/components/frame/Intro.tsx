// The opening moment. The name "Ducky Data" rises a letter at a time, and a ball is bowled in
// from close to the eye, bounces once, and comes to rest as the full stop. Then the curtain
// lifts off the page.
//
// The ball is a 3D model made by Blender: see animation/ball.py. This file and the "intro"
// rules in globals.css only place and move it. There is no script, so it plays from the very
// first paint. It lives in the root layout, which is drawn once per page load: moving between
// pages does not replay it, and a reader who asks for less motion never sees it.

const NAME = "Ducky Data";
const LETTER_GAP_MS = 45; // each letter rises this long after the one before

export function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <p className="intro-name">
        {[...NAME].map((letter, index) => (
          <span key={index} style={{ animationDelay: `${index * LETTER_GAP_MS}ms` }}>
            {letter === " " ? "\u00a0" : letter}
          </span>
        ))}
        <span className="intro-run">
          <span className="intro-ball">
            <i className="intro-spin" />
          </span>
        </span>
      </p>
    </div>
  );
}
