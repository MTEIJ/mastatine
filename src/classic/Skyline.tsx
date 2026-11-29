/**
 * The skyline from the sticker (brand/GUIDE.md, "Motifs"): lattice pylons, a guyed radio mast, a GSM pole and a TV
 * tower, drawn in the ink token and standing on the bottom edge of the drawing, where the name band starts.
 */

type Kind = "pylon" | "radio" | "gsm" | "tv";

interface Structure {
  kind: Kind;
  /** Centre line, in viewBox units. */
  x: number;
  /** Height above the ground. */
  h: number;
}

interface SkylineProps {
  width: number;
  height: number;
  structures: readonly Structure[];
  className?: string;
}

function Pylon({ x, h, ground }: { x: number; h: number; ground: number }) {
  const t = ground - h;
  const w = h * 0.16;
  const at = (f: number) => t + h * f;
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={`M0 ${t} L${-w * 0.35} ${at(0.22)} L${-w * 0.55} ${at(0.5)} L${-w} ${ground} M0 ${t} L${w * 0.35} ${at(0.22)} L${w * 0.55} ${at(0.5)} L${w} ${ground}`} />
      <path d={`M${-w * 1.5} ${at(0.18)} H${w * 1.5} M${-w * 1.2} ${at(0.4)} H${w * 1.2} M${-w * 0.55} ${at(0.5)} H${w * 0.55}`} />
      <path
        d={`M${-w * 0.35} ${at(0.22)} L${w * 0.55} ${at(0.5)} M${w * 0.35} ${at(0.22)} L${-w * 0.55} ${at(0.5)} M${-w * 0.55} ${at(0.5)} L${w} ${ground} M${w * 0.55} ${at(0.5)} L${-w} ${ground}`}
        strokeWidth="1.4"
      />
    </g>
  );
}

function RadioMast({ x, h, ground }: { x: number; h: number; ground: number }) {
  const t = ground - h;
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={`M0 ${ground} V${t}`} />
      <path
        d={`M0 ${t + h * 0.15} L${-h * 0.42} ${ground} M0 ${t + h * 0.15} L${h * 0.42} ${ground} M0 ${t + h * 0.5} L${-h * 0.3} ${ground} M0 ${t + h * 0.5} L${h * 0.3} ${ground}`}
        strokeWidth="1"
      />
      {/* The aircraft warning light. */}
      <circle cx="0" cy={t - 3} r="3" fill="var(--md-coral)" stroke="none" />
    </g>
  );
}

function GsmPole({ x, h, ground }: { x: number; h: number; ground: number }) {
  const t = ground - h;
  const panel = Math.min(16, h * 0.25);
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={`M0 ${ground} V${t}`} strokeWidth="3.5" />
      <rect x="-9" y={t + 2} width="5" height={panel} rx="1" />
      <rect x="4" y={t + 2} width="5" height={panel} rx="1" />
      <path d={`M-12 ${t + panel + 6} H12`} />
    </g>
  );
}

function TvTower({ x, h, ground }: { x: number; h: number; ground: number }) {
  const t = ground - h;
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={`M-6 ${ground} L-3 ${t + h * 0.3} M6 ${ground} L3 ${t + h * 0.3}`} />
      <ellipse cx="0" cy={t + h * 0.26} rx="13" ry="8" />
      <path d={`M-3 ${t + h * 0.2} V${t + h * 0.1} H3 V${t + h * 0.2} M0 ${t + h * 0.1} V${t}`} />
    </g>
  );
}

const DRAW: Record<Kind, typeof Pylon> = { pylon: Pylon, radio: RadioMast, gsm: GsmPole, tv: TvTower };

export default function Skyline({ width, height, structures, className }: SkylineProps) {
  const ground = height - 1;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMax meet"
      className={className}
      fill="none"
      stroke="var(--ink)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {structures.map(({ kind, x, h }) => {
        const Draw = DRAW[kind];
        return <Draw key={`${kind}-${x}`} x={x} h={h} ground={ground} />;
      })}
    </svg>
  );
}

/** The full skyline, for wide screens. */
export const WIDE_SKYLINE: readonly Structure[] = [
  { kind: "pylon", x: 70, h: 120 },
  { kind: "radio", x: 190, h: 140 },
  { kind: "gsm", x: 285, h: 70 },
  { kind: "tv", x: 390, h: 150 },
  { kind: "pylon", x: 510, h: 95 },
  { kind: "radio", x: 600, h: 110 },
  { kind: "pylon", x: 700, h: 130 },
  { kind: "gsm", x: 790, h: 60 },
  { kind: "pylon", x: 880, h: 100 },
];

/** A low, sparse skyline for phones, so the introduction does not push the rest of the page down. */
export const PHONE_SKYLINE: readonly Structure[] = [
  { kind: "pylon", x: 50, h: 64 },
  { kind: "radio", x: 140, h: 74 },
  { kind: "gsm", x: 215, h: 38 },
  { kind: "tv", x: 290, h: 80 },
  { kind: "pylon", x: 375, h: 52 },
];
