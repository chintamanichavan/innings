// The Ducky Data mark: a duckling hatching from an egg. In cricket a duck is a score of
// nought, named for the egg-shaped 0 on the scoreboard, so the egg is the nought; its crack
// is drawn as a rising line, the data. The still mark is the hatched egg, with the shell's top
// sitting on the duckling's head like a cap.
//
// With `play`, CSS runs the hatch once (rules ".hatch" in globals.css): the egg settles,
// wobbles, cracks along the line, the cap lifts and the duckling pops out. The final frame is
// the default, so a still mark, or a reader who asks for less motion, sees the logo.
//
// `id` must differ between marks on one page: the two halves of the shell are cut by clip
// paths, which are found by id.

interface HatchProps {
  id: string;
  play?: boolean;
  label?: string; // what a screen reader hears; none means the mark is decoration
}

// The crack, left to right: a line that rises, as a chart would.
const CRACK = "30,66 38,60 46,66 54,56 62,63 70,54 78,60 90,52";
const ABOVE = `0,0 120,0 120,52 ${CRACK.split(" ").reverse().join(" ")} 0,66`;
const BELOW = `0,120 120,120 120,52 ${CRACK.split(" ").reverse().join(" ")} 0,66`;
const SHELL = { cx: 60, cy: 72, rx: 30, ry: 38, fill: "#f5eedc", stroke: "#c9b98f", strokeWidth: 2.5 };

export function Hatch({ id, play = false, label }: HatchProps) {
  const named = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const above = `${id}-above`;
  const below = `${id}-below`;
  return (
    <svg className={play ? "hatch play" : "hatch"} viewBox="18 0 86 120" {...named}>
      <defs>
        <clipPath id={above}>
          <polygon points={ABOVE} />
        </clipPath>
        <clipPath id={below}>
          <polygon points={BELOW} />
        </clipPath>
      </defs>
      <ellipse cx="60" cy="113" rx="24" ry="3.5" fill="#000" opacity=".3" />
      <g className="h-eggs">
        <ellipse className="h-whole" {...SHELL} />
        <g className="h-head">
          <circle cx="60" cy="54" r="18" fill="#ffc93c" />
          <path
            d="M50 42 C54 38 60 37 64 39"
            stroke="#ffe08a"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
          <path d="M76 53 C82 50.5 90 52 91.5 56 C88.5 60.5 81 61 76 59 Z" fill="#f2711c" />
          <path d="M77 56.5 C82 57 86.5 56.6 90 56" stroke="#c4540f" strokeWidth="1.2" fill="none" />
          <circle cx="68" cy="49" r="3.1" fill="#0d1218" />
          <circle cx="69.1" cy="47.9" r="1.05" fill="#fff" />
        </g>
        <g className="h-bottom" clipPath={`url(#${below})`}>
          <ellipse {...SHELL} />
          <ellipse cx="51" cy="86" rx="9" ry="14" fill="#fffaf0" opacity=".55" />
        </g>
        <g className="h-top" clipPath={`url(#${above})`}>
          <ellipse {...SHELL} />
          <ellipse cx="50" cy="48" rx="6" ry="5" fill="#fffaf0" opacity=".6" />
        </g>
        <polyline
          className="h-crack"
          points={CRACK}
          pathLength={1}
          fill="none"
          stroke="#1b2a3a"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
