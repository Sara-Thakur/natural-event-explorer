export function HolidayGarlandLights() {
  const bulbs = Array.from({ length: 24 }, (_, i) => {
    const x = 1.8 + i * 4.18;
    const dip = Math.sin((i % 4) * (Math.PI / 3)) * 5.2;
    const colors = ['#e6be6a', '#c94c4c', '#f6f1e7', '#b9e2df', '#e6be6a'];
    const color = colors[i % colors.length];
    return {
      x,
      y: 3.2 + dip,
      color,
      delay: `${(i * 0.23).toFixed(2)}s`,
      dur: `${(2.4 + (i % 4) * 0.45).toFixed(1)}s`,
    };
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-20 h-4 w-full overflow-hidden bg-[#0b1c17]"
    >
      <svg
        viewBox="0 0 100 14"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        {/* Subtle pine-bough garland drape */}
        <path
          d="M0 3 Q 6.2 10.5, 12.5 3 T 25 3 T 37.5 3 T 50 3 T 62.5 3 T 75 3 T 87.5 3 T 100 3"
          fill="none"
          stroke="#275243"
          strokeWidth="1.5"
          strokeOpacity="0.85"
        />
        <path
          d="M0 3 Q 6.2 10.5, 12.5 3 T 25 3 T 37.5 3 T 50 3 T 62.5 3 T 75 3 T 87.5 3 T 100 3"
          fill="none"
          stroke="rgba(230, 190, 106, 0.35)"
          strokeWidth="0.3"
        />
        {bulbs.map((bulb, idx) => (
          <g key={idx}>
            <circle
              cx={bulb.x}
              cy={bulb.y}
              r="2.2"
              fill={bulb.color}
              opacity="0.2"
              className="fairy-bulb"
              style={{ animationDelay: bulb.delay, animationDuration: bulb.dur }}
            />
            <circle
              cx={bulb.x}
              cy={bulb.y}
              r="0.78"
              fill={bulb.color}
              className="fairy-bulb"
              style={{ animationDelay: bulb.delay, animationDuration: bulb.dur }}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function CornerFrostFern() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 140 140"
      className="pointer-events-none absolute right-0 top-0 h-28 w-28 opacity-80"
    >
      {/* Delicate etched holly & pine branch */}
      <g stroke="#2c5e4d" strokeWidth="1.15" fill="none" strokeLinecap="round">
        <path d="M138 4 Q 112 20, 88 50" strokeOpacity="0.45" />
        <path d="M126 14 L128 31 M126 14 L109 12" strokeOpacity="0.32" />
        <path d="M114 25 L117 42 M114 25 L96 22" strokeOpacity="0.3" />
      </g>
      {/* Minimal holly leaves */}
      <path
        d="M119 18 C110 11, 101 16, 104 25 C112 28, 118 24, 119 18 Z"
        fill="#2c5e4d"
        fillOpacity="0.2"
        stroke="#2c5e4d"
        strokeOpacity="0.35"
        strokeWidth="0.75"
      />
      <path
        d="M122 22 C130 28, 128 38, 118 39 C114 32, 116 25, 122 22 Z"
        fill="#1f4c3d"
        fillOpacity="0.18"
        stroke="#2c5e4d"
        strokeOpacity="0.35"
        strokeWidth="0.75"
      />
      {/* Festive cranberry berries */}
      <circle cx="119" cy="20" r="2.7" fill="#9e2a2b" fillOpacity="0.82" />
      <circle cx="124" cy="18" r="2.2" fill="#b83738" fillOpacity="0.78" />
      <circle cx="121" cy="24.5" r="2.1" fill="#8b2223" fillOpacity="0.8" />
      {/* Tiny gold accent sparkle */}
      <circle cx="88" cy="50" r="1.4" fill="#d9a441" fillOpacity="0.7" />
      <circle cx="109" cy="12" r="1.1" fill="#d9a441" fillOpacity="0.65" />
    </svg>
  );
}

export function ArcticSnowEdge() {
  return (
    <div aria-hidden="true" className="pointer-events-none relative w-full overflow-hidden leading-none">
      <svg
        viewBox="0 0 1200 32"
        preserveAspectRatio="none"
        className="block h-6 w-full sm:h-8"
      >
        {/* Distant glacier-mint snow ridge */}
        <path
          d="M0 17 Q 90 5, 180 15 T 360 12 T 540 19 T 720 10 T 900 17 T 1080 11 T 1200 16 L 1200 32 L 0 32 Z"
          fill="#b9e2df"
          fillOpacity="0.32"
        />
        {/* Mid warm linen drift */}
        <path
          d="M0 21 Q 120 12, 235 20 T 465 16 T 690 22 T 915 14 T 1105 20 T 1200 18 L 1200 32 L 0 32 Z"
          fill="#ede5d6"
          fillOpacity="0.72"
        />
        {/* Foreground warm snow-ivory bank blending cleanly into #f6f1e7 */}
        <path
          d="M0 24 Q 105 16, 210 23 T 420 20 T 640 25 T 860 19 T 1060 24 T 1200 22 L 1200 32 L 0 32 Z"
          fill="#f6f1e7"
        />
        {/* Delicate hanging icicles along outer edges */}
        <path
          d="M38 0 L43 11 L48 0 Z M66 0 L69 7 L72 0 Z M92 0 L96 13 L100 0 Z M1098 0 L1102 10 L1106 0 Z M1124 0 L1129 14 L1134 0 Z M1156 0 L1160 8 L1164 0 Z"
          fill="#b9e2df"
          fillOpacity="0.52"
        />
      </svg>
    </div>
  );
}

export function FooterSpruceAccent() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 132 28"
      className="h-6 w-28 shrink-0"
    >
      <path d="M16 25 L16 20 M16 5 L8 20 L24 20 Z M16 10 L10 21 L22 21 Z" fill="#295d4c" />
      <path d="M36 25 L36 19 M36 2 L26 21 L46 21 Z M36 8 L28 20 L44 20 Z" fill="#377560" />
      <path d="M56 25 L56 20 M56 7 L49 20 L63 20 Z" fill="#214d3f" />
      <path d="M88 25 L88 20 M88 6 L80 20 L96 20 Z" fill="#2e6754" />
      <path d="M108 25 L108 19 M108 3 L99 21 L117 21 Z" fill="#377560" />
      {/* Tiny snow caps */}
      <path d="M36 2 L32 8 L40 8 Z M108 3 L104 9 L112 9 Z" fill="#f6f1e7" fillOpacity="0.7" />
      {/* Ornaments & golden stars */}
      <circle cx="36" cy="2.2" r="1.6" fill="#e6be6a" />
      <circle cx="108" cy="3.2" r="1.4" fill="#e6be6a" />
      <circle cx="33" cy="14" r="1.1" fill="#c94c4c" />
      <circle cx="39" cy="17" r="1.1" fill="#f6f1e7" />
      <circle cx="18" cy="15" r="1.05" fill="#e6be6a" />
      <circle cx="105" cy="16" r="1.05" fill="#c94c4c" />
      <circle cx="111" cy="12" r="1.0" fill="#e6be6a" />
    </svg>
  );
}
