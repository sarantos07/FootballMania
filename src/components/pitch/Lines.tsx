/**
 * The pitch markings: touchlines and goal lines (from the top goal at 192px
 * down to the bottom goal above the footer), the halfway line and the centre
 * circle with its spot, penalty areas at both ends, corner arcs and waving
 * corner flags, in Ballzy pixels. Rendered inside .page by
 * SiteFooter, behind the content; pure CSS and SVG.
 */
const R = 48; // centre circle radius, in pixels (--px)

/** A ring's pixels, one rect each; rows from `fromY` down (for the penalty arc). */
function ring(R: number, fromY = 0) {
  const size = 2 * R + 1;
  const out = [];
  for (let y = fromY; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // The pixel is on the ring if the circle passes through its square.
      const corners = [0, 1].flatMap((cx) => [0, 1].map((cy) => Math.hypot(x + cx - R - 0.5, y + cy - R - 0.5)));
      if (Math.min(...corners) < R - 0.5 && Math.max(...corners) > R - 0.5) out.push(<rect key={`${x}-${y}`} x={x} y={y - fromY} width={1} height={1} />);
    }
  }
  return out;
}

// Penalty area, in pixels from the goal line (stylised, not to scale).
const BOX_DEPTH = 44;
const SPOT = 30; // penalty spot's middle row
const D = 20; // radius of the arc outside the box, around the spot

/** The penalty area, goal area, spot and arc; the bottom one is mirrored in CSS. */
function PenaltyArea({ side }: { side: "top" | "bottom" }) {
  const from = D + (BOX_DEPTH - SPOT); // first ring row outside the box
  return (
    <div className={`penalty penalty--${side}`}>
      <span className="penalty__box" />
      <span className="penalty__six" />
      <span className="penalty__spot" />
      <svg className="penalty__arc" viewBox={`0 0 ${2 * D + 1} ${2 * D + 1 - from}`} shapeRendering="crispEdges">
        {ring(D, from)}
      </svg>
    </div>
  );
}

const ARC = 6; // corner arc radius, in pixels

/** A quarter ring for the top-left corner; mirrored in CSS for the others. */
function arc() {
  const out = [];
  for (let y = 1; y <= ARC + 1; y++) {
    for (let x = 1; x <= ARC + 1; x++) {
      const corners = [0, 1].flatMap((cx) => [0, 1].map((cy) => Math.hypot(x + cx - 0.5, y + cy - 0.5)));
      if (Math.min(...corners) < ARC && Math.max(...corners) > ARC) out.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  }
  return out;
}

const K = "#141414";
const CREAM = "#f6f2e6";
const ORANGE = "#ff8a1f";

/** One frame of the flag; dys shifts each column down to make the wave. */
function cloth(dys: number[], key: string) {
  const out: React.ReactElement[] = [];
  dys.forEach((dy, c) => {
    const x = 2 + c;
    out.push(<rect key={`k${c}`} x={x} y={1 + dy} width={1} height={8} fill={K} />);
    if (c === 0 || c === dys.length - 1) return;
    for (let r = 1; r <= 6; r++) {
      const orange = (Math.floor((c - 1) / 3) + Math.floor((r - 1) / 3)) % 2 === 0;
      out.push(<rect key={`${c}-${r}`} x={x} y={1 + dy + r} width={1} height={1} fill={orange ? ORANGE : CREAM} />);
    }
  });
  return <g key={key} className={`corner-flag__${key}`}>{out}</g>;
}

/** A pixel corner flag: a cream pole and an orange/cream checked flag that waves. */
function Flag({ corner }: { corner: string }) {
  return (
    <svg className={`corner-flag corner-flag--${corner}`} viewBox="0 0 13 24" shapeRendering="crispEdges">
      {cloth([0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1], "f1")}
      {cloth([0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0], "f2")}
      <rect x={0} y={0} width={3} height={24} fill={K} />
      <rect x={1} y={1} width={1} height={23} fill={CREAM} />
    </svg>
  );
}

const CORNERS = ["tl", "tr", "bl", "br"];

export function PitchLines() {
  return (
    <div className="pitch-lines" aria-hidden="true">
      <span className="pitch-lines__half" />
      <PenaltyArea side="top" />
      <PenaltyArea side="bottom" />
      <svg className="pitch-lines__circle" viewBox={`0 0 ${2 * R + 1} ${2 * R + 1}`} shapeRendering="crispEdges">
        {ring(R)}
        <rect x={R - 1} y={R - 1} width={3} height={3} />
      </svg>
      {CORNERS.map((c) => (
        <svg key={`a${c}`} className={`corner-arc corner-arc--${c}`} viewBox={`0 0 ${ARC + 2} ${ARC + 2}`} shapeRendering="crispEdges">
          {arc()}
        </svg>
      ))}
      {CORNERS.map((c) => (
        <Flag key={`f${c}`} corner={c} />
      ))}
    </div>
  );
}
