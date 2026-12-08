// Ducky, the Ducky Data mascot, drawn as a flat vector: cream body, amber bill and webbed feet,
// a navy cricket cap, and a bat tucked under one wing. Ducky faces right.
//
// Ducky stands still unless something around it asks it to walk: a `walking` class on the
// svg, or a rule in globals.css (the intro, the wordmark on hover, a duck on a scorecard).
// Walking is CSS only: the legs swing from the hip and the body bobs and rocks. With less
// motion asked for, Ducky stands.

interface DuckyProps {
  walking?: boolean;
  className?: string;
  label?: string; // what a screen reader hears; none means Ducky is decoration
}

export function Ducky({ walking = false, className = "", label }: DuckyProps) {
  const named = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <svg className={`ducky ${walking ? "walking" : ""} ${className}`} viewBox="0 0 124 112" {...named}>
      <ellipse cx="60" cy="107" rx="27" ry="3" fill="#000" opacity=".28" />
      <g className="leg far">
        <path d="M66 84 V101" stroke="#d98a0b" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M62 100 Q67 98 72 99 L80 102 Q73 106 64 105 Q60 103 62 100 Z" fill="#d98a0b" />
      </g>
      <g className="bod">
        <path d="M30 58 C22 55 16 49 12 41 C21 44 29 46 36 47 Z" fill="#e8dcc0" />
        <g className="leg near">
          <path d="M52 84 V102" stroke="#ffb627" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M48 101 Q53 99 58 100 L66 103 Q59 107 50 106 Q46 104 48 101 Z" fill="#ffb627" />
        </g>
        <path
          d="M24 62 C24 43 42 35 60 37 C78 39 93 47 93 63 C93 80 77 91 57 91 C37 91 24 80 24 62 Z"
          fill="#f5eedc"
        />
        <g transform="rotate(-24 54 72)">
          <rect
            x="14"
            y="67"
            width="46"
            height="11"
            rx="4"
            fill="#ecc98c"
            stroke="#c99a52"
            strokeWidth="1.5"
          />
          <line x1="20" y1="72.5" x2="54" y2="72.5" stroke="#d7ae6c" strokeWidth="1.2" />
          <rect x="58" y="69.5" width="20" height="6" rx="3" fill="#1b222b" />
        </g>
        <path d="M40 60 C44 50 60 48 71 54 C74 65 65 75 51 74 C44 72 39 67 40 60 Z" fill="#e7dbbf" />
        <path
          d="M47 66 C53 69 60 69 66 65"
          stroke="#d6c7a5"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="82" cy="35" r="17.5" fill="#f5eedc" />
        <path d="M97 35 C104 32.5 113 34 114.5 38 C111 42.5 103 43 97 41 Z" fill="#ffb627" />
        <path d="M98 38.5 C104 39 109 38.6 113 38" stroke="#d98a0b" strokeWidth="1.2" fill="none" />
        <circle cx="89" cy="31" r="3.2" fill="#0d1218" />
        <circle cx="90.2" cy="29.9" r="1.1" fill="#fff" />
        <path d="M65 29 C65 16 75 11 84 11 C94 11 100 18 100 26 Z" fill="#1f3a5c" />
        <path d="M96 25 C104 24 109 26 111 28.5 C105 30.5 99 29.5 96 28 Z" fill="#142a45" />
        <path
          d="M70 21 C76 16 86 15 93 19"
          stroke="#2c5180"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="83" cy="11.5" r="1.8" fill="#ffb627" />
      </g>
    </svg>
  );
}
